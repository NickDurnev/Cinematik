import { Logger } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { Test, TestingModule } from "@nestjs/testing";
import { Server, Socket } from "socket.io";

import UsersRepository from "@/auth/user.repository";
import { PairsGateway } from "@/pairs/pairs.gateway";
import { PairsRepository } from "@/pairs/pairs.repository";
import type { PairSession } from "@/pairs/schema";

const memberId = "user-1";
const otherMemberId = "user-2";
const pairId = "pair-1";

const mockPair = {
  id: pairId,
  user1_id: memberId,
  user2_id: otherMemberId,
  created_at: new Date(),
};

describe("PairsGateway", () => {
  let gateway: PairsGateway;

  const mockPairsRepository = {
    findPairById: jest.fn(),
    getPartnerIds: jest.fn(),
  };

  const emit = jest.fn();
  // The rooms of a socket: join and leave change them, as socket.io does.
  const roomMembership = (id: string) => {
    const rooms = new Set<string>([id]);
    return {
      rooms,
      join: jest.fn((room: string) => {
        rooms.add(room);
      }),
      leave: jest.fn((room: string) => {
        rooms.delete(room);
      }),
    };
  };
  const makeClient = (
    userId: string | undefined,
    connected = true,
    id = "socket-1",
  ) =>
    ({
      id,
      connected,
      data: { userId },
      ...roomMembership(id),
      to: jest.fn().mockReturnValue({ emit }),
    }) as unknown as Socket;

  const mockJwtService = { verifyAsync: jest.fn() };
  const mockUsersRepository = { findById: jest.fn() };

  beforeEach(async () => {
    mockPairsRepository.getPartnerIds.mockResolvedValue([]);
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PairsGateway,
        { provide: JwtService, useValue: mockJwtService },
        { provide: PairsRepository, useValue: mockPairsRepository },
        { provide: UsersRepository, useValue: mockUsersRepository },
      ],
    }).compile();

    gateway = module.get(PairsGateway);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe("handleConnection", () => {
    const claims = { id: memberId, name: "Alice", email: "alice@example.com" };

    const makeHandshakeClient = (
      handshake: {
        auth: Record<string, unknown>;
        query: Record<string, unknown>;
      } = { auth: { token: "token" }, query: {} },
    ) => {
      const client = {
        id: "socket-1",
        connected: true,
        handshake,
        data: {},
        ...roomMembership("socket-1"),
        emit: jest.fn(),
        to: jest.fn().mockReturnValue({ emit }),
        disconnect: jest.fn(() => {
          client.connected = false;
        }),
      };
      return client as unknown as Socket;
    };

    describe("client events that arrive during the handshake check", () => {
      let resolveUser: (user: { id: string } | null) => void;

      beforeEach(() => {
        mockJwtService.verifyAsync.mockResolvedValue({
          ...claims,
          typ: "access",
        });
        mockUsersRepository.findById.mockReturnValue(
          new Promise(resolve => {
            resolveUser = resolve;
          }),
        );
        mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      });

      it("should join the pair room when join-pair arrives before the user is loaded", async () => {
        const client = makeHandshakeClient();

        const connecting = gateway.handleConnection(client);
        const joining = gateway.handleJoinPair(client, pairId);
        resolveUser({ id: memberId });
        await Promise.all([connecting, joining]);

        expect(client.join).toHaveBeenCalledWith(`pair:${pairId}`);
        expect(emit).toHaveBeenCalledWith("pair-user-online", {
          userId: memberId,
          pairId,
        });
      });

      it("should send the user id with pair-user-offline when join-pair and leave-pair arrive before the user is loaded", async () => {
        const client = makeHandshakeClient();

        const connecting = gateway.handleConnection(client);
        const joining = gateway.handleJoinPair(client, pairId);
        const leaving = gateway.handleLeavePair(client, pairId);
        resolveUser({ id: memberId });
        await Promise.all([connecting, joining, leaving]);

        expect(client.leave).toHaveBeenCalledWith(`pair:${pairId}`);
        expect(emit).toHaveBeenCalledWith("pair-user-offline", {
          userId: memberId,
          pairId,
        });
      });

      it("should send the user id with partner-typing when join-pair and typing arrive before the user is loaded", async () => {
        const client = makeHandshakeClient();

        const connecting = gateway.handleConnection(client);
        const joining = gateway.handleJoinPair(client, pairId);
        const typing = gateway.handleTyping(client, {
          pairId,
          isTyping: true,
        });
        resolveUser({ id: memberId });
        await Promise.all([connecting, joining, typing]);

        expect(emit).toHaveBeenCalledWith("partner-typing", {
          userId: memberId,
          isTyping: true,
        });
        expect(emit).not.toHaveBeenCalledWith(
          "partner-typing",
          expect.objectContaining({ userId: undefined }),
        );
      });

      it("should join no room and emit nothing when the handshake is refused after join-pair arrived", async () => {
        const client = makeHandshakeClient();

        const connecting = gateway.handleConnection(client);
        const joining = gateway.handleJoinPair(client, pairId);
        const leaving = gateway.handleLeavePair(client, pairId);
        const typing = gateway.handleTyping(client, {
          pairId,
          isTyping: true,
        });
        resolveUser(null);
        await Promise.all([connecting, joining, leaving, typing]);

        expect(client.disconnect).toHaveBeenCalled();
        expect(client.join).not.toHaveBeenCalled();
        expect(mockPairsRepository.findPairById).not.toHaveBeenCalled();
        expect(emit).not.toHaveBeenCalled();
      });

      it("should keep no presence entry and send no user-online when the socket closes during the check", async () => {
        const client = makeHandshakeClient();

        const connecting = gateway.handleConnection(client);
        (client as unknown as { connected: boolean }).connected = false;
        gateway.handleDisconnect(client);
        resolveUser({ id: memberId });
        await connecting;

        expect(gateway.isUserOnline(memberId)).toBe(false);
        expect(gateway.getOnlineUsers()).toEqual([]);
        expect(client.join).not.toHaveBeenCalled();
        expect(gateway.server.emit).not.toHaveBeenCalled();
      });
    });

    beforeEach(() => {
      gateway.server = {
        emit: jest.fn(),
        to: jest.fn().mockReturnValue({ emit: jest.fn() }),
      } as unknown as Server;
    });

    it('should connect the user of a token with typ "access"', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        ...claims,
        typ: "access",
      });
      mockUsersRepository.findById.mockResolvedValue({ id: memberId });
      const client = makeHandshakeClient();

      await gateway.handleConnection(client);

      expect(mockUsersRepository.findById).toHaveBeenCalledWith(memberId);
      expect(client.disconnect).not.toHaveBeenCalled();
      expect(client.join).toHaveBeenCalledWith(`user:${memberId}`);
      expect(client.data.userId).toBe(memberId);
    });

    it("should connect the user of the token in the handshake auth", async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        ...claims,
        typ: "access",
      });
      mockUsersRepository.findById.mockResolvedValue({ id: memberId });
      const client = makeHandshakeClient({
        auth: { token: "auth-token" },
        query: {},
      });

      await gateway.handleConnection(client);

      expect(mockJwtService.verifyAsync).toHaveBeenCalledWith("auth-token");
      expect(client.disconnect).not.toHaveBeenCalled();
      expect(client.join).toHaveBeenCalledWith(`user:${memberId}`);
    });

    it("should disconnect a connection that sends the token only in the query", async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        ...claims,
        typ: "access",
      });
      mockUsersRepository.findById.mockResolvedValue({ id: memberId });
      const client = makeHandshakeClient({
        auth: {},
        query: { token: "query-token" },
      });

      await gateway.handleConnection(client);

      expect(mockJwtService.verifyAsync).not.toHaveBeenCalled();
      expect(client.disconnect).toHaveBeenCalled();
      expect(client.join).not.toHaveBeenCalled();
    });

    it.each([
      ["an empty string", ""],
      ["a number", 42],
      ["an object", { token: "token" }],
    ])("should disconnect a connection whose auth token is %s", async (_label, token) => {
      mockJwtService.verifyAsync.mockResolvedValue({
        ...claims,
        typ: "access",
      });
      mockUsersRepository.findById.mockResolvedValue({ id: memberId });
      const client = makeHandshakeClient({ auth: { token }, query: {} });

      await gateway.handleConnection(client);

      expect(mockJwtService.verifyAsync).not.toHaveBeenCalled();
      expect(client.disconnect).toHaveBeenCalled();
      expect(client.join).not.toHaveBeenCalled();
    });

    it("should connect the user of a token without a type", async () => {
      mockJwtService.verifyAsync.mockResolvedValue(claims);
      mockUsersRepository.findById.mockResolvedValue({ id: memberId });
      const client = makeHandshakeClient();

      await gateway.handleConnection(client);

      expect(client.disconnect).not.toHaveBeenCalled();
      expect(client.join).toHaveBeenCalledWith(`user:${memberId}`);
    });

    it('should disconnect a token with typ "refresh"', async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        ...claims,
        typ: "refresh",
      });
      mockUsersRepository.findById.mockResolvedValue({ id: memberId });
      const client = makeHandshakeClient();

      await gateway.handleConnection(client);

      expect(client.disconnect).toHaveBeenCalled();
      expect(client.join).not.toHaveBeenCalled();
      expect(mockUsersRepository.findById).not.toHaveBeenCalled();
    });

    it("should disconnect a token with an unknown type", async () => {
      mockJwtService.verifyAsync.mockResolvedValue({ ...claims, typ: "other" });
      mockUsersRepository.findById.mockResolvedValue({ id: memberId });
      const client = makeHandshakeClient();

      await gateway.handleConnection(client);

      expect(client.disconnect).toHaveBeenCalled();
      expect(client.join).not.toHaveBeenCalled();
    });

    it("should disconnect a token whose user does not exist", async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        ...claims,
        typ: "access",
      });
      mockUsersRepository.findById.mockResolvedValue(null);
      const client = makeHandshakeClient();

      await gateway.handleConnection(client);

      expect(client.disconnect).toHaveBeenCalled();
      expect(client.join).not.toHaveBeenCalled();
    });

    it("should log an error, not a refused token, and disconnect when the user lookup fails", async () => {
      mockJwtService.verifyAsync.mockResolvedValue({
        ...claims,
        typ: "access",
      });
      mockUsersRepository.findById.mockRejectedValue(
        new TypeError("lookup failed for user-1"),
      );
      const errorLog = jest
        .spyOn(Logger.prototype, "error")
        .mockImplementation(() => undefined);
      const warnLog = jest
        .spyOn(Logger.prototype, "warn")
        .mockImplementation(() => undefined);
      const client = makeHandshakeClient();

      await gateway.handleConnection(client);

      expect(errorLog).toHaveBeenCalledWith(
        "Socket handshake: the user lookup failed (TypeError)",
      );
      expect(warnLog).not.toHaveBeenCalledWith(
        expect.stringContaining("Invalid token"),
      );
      expect(client.disconnect).toHaveBeenCalled();
      expect(client.join).not.toHaveBeenCalled();
      expect(gateway.isUserOnline(memberId)).toBe(false);
      expect(gateway.getOnlineUsers()).toEqual([]);
      errorLog.mockRestore();
      warnLog.mockRestore();
    });
  });

  describe("handleJoinPair", () => {
    it("should join the pair room and emit pair-user-online when the user is a member", async () => {
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      const client = makeClient(otherMemberId);

      await gateway.handleJoinPair(client, pairId);

      expect(mockPairsRepository.findPairById).toHaveBeenCalledWith(pairId);
      expect(client.join).toHaveBeenCalledWith(`pair:${pairId}`);
      expect(client.to).toHaveBeenCalledWith(`pair:${pairId}`);
      expect(emit).toHaveBeenCalledWith("pair-user-online", {
        userId: otherMemberId,
        pairId,
      });
    });

    it("should join nothing and emit nothing when the user is not a member", async () => {
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      const client = makeClient("user-3");

      await gateway.handleJoinPair(client, pairId);

      expect(client.join).not.toHaveBeenCalled();
      expect(client.to).not.toHaveBeenCalled();
      expect(emit).not.toHaveBeenCalled();
    });

    it("should join nothing and emit nothing when the pair does not exist", async () => {
      mockPairsRepository.findPairById.mockResolvedValue(null);
      const client = makeClient(memberId);

      await gateway.handleJoinPair(client, "missing");

      expect(client.join).not.toHaveBeenCalled();
      expect(emit).not.toHaveBeenCalled();
    });

    it("should join nothing and emit nothing when the socket has no user", async () => {
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      const client = makeClient(undefined);

      await gateway.handleJoinPair(client, pairId);

      expect(client.join).not.toHaveBeenCalled();
      expect(client.to).not.toHaveBeenCalled();
      expect(emit).not.toHaveBeenCalled();
    });

    it("should join nothing and emit nothing when the socket disconnected during the lookup", async () => {
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      const client = makeClient(memberId, false);

      await gateway.handleJoinPair(client, pairId);

      expect(client.join).not.toHaveBeenCalled();
      expect(client.to).not.toHaveBeenCalled();
      expect(emit).not.toHaveBeenCalled();
    });

    it("should not throw when the pair id is malformed", async () => {
      mockPairsRepository.findPairById.mockRejectedValue(new Error("invalid"));
      const client = makeClient(memberId);

      await expect(
        gateway.handleJoinPair(client, "not-a-uuid"),
      ).resolves.toBeUndefined();
      await expect(
        gateway.handleJoinPair(client, undefined as unknown as string),
      ).resolves.toBeUndefined();

      expect(client.join).not.toHaveBeenCalled();
      expect(emit).not.toHaveBeenCalled();
    });
  });

  describe("handleLeavePair", () => {
    it("should leave the room and emit nothing when the socket is not in the pair room", async () => {
      const client = makeClient(memberId);

      await gateway.handleLeavePair(client, pairId);

      expect(client.leave).toHaveBeenCalledWith(`pair:${pairId}`);
      expect(client.to).not.toHaveBeenCalled();
      expect(emit).not.toHaveBeenCalled();
    });

    it("should emit pair-user-offline once when the socket was in the pair room", async () => {
      const client = makeClient(memberId);
      client.join(`pair:${pairId}`);

      await gateway.handleLeavePair(client, pairId);

      expect(client.leave).toHaveBeenCalledWith(`pair:${pairId}`);
      expect(client.rooms.has(`pair:${pairId}`)).toBe(false);
      expect(client.to).toHaveBeenCalledWith(`pair:${pairId}`);
      expect(emit).toHaveBeenCalledTimes(1);
      expect(emit).toHaveBeenCalledWith("pair-user-offline", {
        userId: memberId,
        pairId,
      });
    });

    it("should leave nothing and emit nothing when the pair id is not a string", async () => {
      const client = makeClient(memberId);

      await gateway.handleLeavePair(client, {
        pairId,
      } as unknown as string);

      expect(client.leave).not.toHaveBeenCalled();
      expect(emit).not.toHaveBeenCalled();
    });
  });

  describe("handleTyping", () => {
    it("should emit nothing on typing when the socket is not in the pair room", async () => {
      const client = makeClient(memberId);

      await gateway.handleTyping(client, { pairId, isTyping: true });

      expect(client.to).not.toHaveBeenCalled();
      expect(emit).not.toHaveBeenCalled();
    });

    it("should emit partner-typing to the pair room when the socket is in it", async () => {
      const client = makeClient(memberId);
      client.join(`pair:${pairId}`);

      await gateway.handleTyping(client, { pairId, isTyping: true });

      expect(client.to).toHaveBeenCalledWith(`pair:${pairId}`);
      expect(emit).toHaveBeenCalledWith("partner-typing", {
        userId: memberId,
        isTyping: true,
      });
    });

    it("should emit nothing on typing when the pair id is not a string", async () => {
      const client = makeClient(memberId);
      client.join(`pair:${pairId}`);

      await gateway.handleTyping(client, {
        pairId: [pairId] as unknown as string,
        isTyping: true,
      });

      expect(client.to).not.toHaveBeenCalled();
      expect(emit).not.toHaveBeenCalled();
    });

    it("should emit nothing on typing when the payload is missing", async () => {
      const client = makeClient(memberId);

      await expect(
        gateway.handleTyping(
          client,
          undefined as unknown as { pairId: string; isTyping: boolean },
        ),
      ).resolves.toBeUndefined();

      expect(emit).not.toHaveBeenCalled();
    });
  });

  describe("join-pair and leave-pair order", () => {
    const room = `pair:${pairId}`;
    const deferred = () => {
      let resolve!: (value: unknown) => void;
      let reject!: (reason: unknown) => void;
      const promise = new Promise((res, rej) => {
        resolve = res;
        reject = rej;
      });
      return { promise, resolve, reject };
    };
    const roomCalls = (client: Socket) =>
      [
        ...(client.join as jest.Mock).mock.calls.map((c, i) => ({
          name: "join",
          arg: c[0],
          order: (client.join as jest.Mock).mock.invocationCallOrder[i],
        })),
        ...(client.leave as jest.Mock).mock.calls.map((c, i) => ({
          name: "leave",
          arg: c[0],
          order: (client.leave as jest.Mock).mock.invocationCallOrder[i],
        })),
      ]
        .sort((a, b) => a.order - b.order)
        .map(({ name, arg }) => `${name} ${arg}`);

    it("should leave the room last when leave-pair arrives while the join lookup is pending", async () => {
      const lookup = deferred();
      mockPairsRepository.findPairById.mockReturnValue(lookup.promise);
      const client = makeClient(memberId);

      const joining = gateway.handleJoinPair(client, pairId);
      const leaving = gateway.handleLeavePair(client, pairId);
      lookup.resolve(mockPair);
      await Promise.all([joining, leaving]);

      expect(roomCalls(client)).toEqual([`join ${room}`, `leave ${room}`]);
      const names = emit.mock.calls.map(call => call[0]);
      expect(names).toEqual(["pair-user-online", "pair-user-offline"]);
    });

    it("should join the room last when join, leave and join arrive in a row", async () => {
      const first = deferred();
      const second = deferred();
      mockPairsRepository.findPairById
        .mockReturnValueOnce(first.promise)
        .mockReturnValueOnce(second.promise);
      const client = makeClient(memberId);

      const a = gateway.handleJoinPair(client, pairId);
      const b = gateway.handleLeavePair(client, pairId);
      const c = gateway.handleJoinPair(client, pairId);
      second.resolve(mockPair);
      first.resolve(mockPair);
      await Promise.all([a, b, c]);

      expect(roomCalls(client)).toEqual([
        `join ${room}`,
        `leave ${room}`,
        `join ${room}`,
      ]);
      expect(emit.mock.calls.map(call => call[0])).toEqual([
        "pair-user-online",
        "pair-user-offline",
        "pair-user-online",
      ]);
    });

    it("should run a later join when an earlier lookup rejects", async () => {
      const first = deferred();
      mockPairsRepository.findPairById
        .mockReturnValueOnce(first.promise)
        .mockResolvedValueOnce(mockPair);
      const client = makeClient(memberId);

      const a = gateway.handleJoinPair(client, pairId);
      const b = gateway.handleJoinPair(client, pairId);
      first.reject(new Error("db down"));
      await Promise.all([a, b]);

      expect(client.join).toHaveBeenCalledTimes(1);
      expect(client.join).toHaveBeenCalledWith(room);
    });

    it("should run a later join when earlier queued work throws", async () => {
      mockPairsRepository.findPairById.mockResolvedValue(mockPair);
      const client = makeClient(memberId);
      (client.leave as jest.Mock).mockImplementationOnce(() => {
        throw new Error("leave failed");
      });

      const leaving = gateway.handleLeavePair(client, pairId);
      const joining = gateway.handleJoinPair(client, pairId);

      await expect(leaving).rejects.toThrow("leave failed");
      await joining;
      expect(client.join).toHaveBeenCalledTimes(1);
      expect(client.join).toHaveBeenCalledWith(room);
    });

    it("should not make a leave on one socket wait for a pending join on another socket", async () => {
      const lookup = deferred();
      mockPairsRepository.findPairById.mockReturnValue(lookup.promise);
      const socketX = makeClient(memberId, true, "socket-x");
      const socketY = makeClient(otherMemberId, true, "socket-y");

      const joining = gateway.handleJoinPair(socketY, pairId);
      await gateway.handleLeavePair(socketX, pairId);

      expect(socketX.leave).toHaveBeenCalledWith(room);
      expect(socketY.join).not.toHaveBeenCalled();

      lookup.resolve(mockPair);
      await joining;
      expect(socketY.join).toHaveBeenCalledWith(room);
    });
  });

  describe("notifySessionCreated", () => {
    it("should emit session-created once to the pair room and both user rooms", () => {
      const serverEmit = jest.fn();
      const server = { to: jest.fn(), emit: serverEmit };
      server.to.mockReturnValue(server);
      gateway.server = server as unknown as Server;
      const session = { id: "session-1", pair_id: pairId } as PairSession;

      gateway.notifySessionCreated(pairId, session, [memberId, otherMemberId]);

      expect(server.to.mock.calls).toEqual([
        [`pair:${pairId}`],
        [`user:${memberId}`],
        [`user:${otherMemberId}`],
      ]);
      expect(serverEmit).toHaveBeenCalledTimes(1);
      expect(serverEmit).toHaveBeenCalledWith(
        "session-created",
        expect.objectContaining({
          type: "session-created",
          data: { ...session, pairId },
        }),
      );
    });
  });
  describe("presence", () => {
    const thirdUserId = "user-3";
    const fourthUserId = "user-4";
    const serverEmit = jest.fn();
    const socketsLeave = jest.fn();
    let server: { to: jest.Mock; emit: jest.Mock; in: jest.Mock };

    // A socket whose handshake passes for `userId`.
    const makeUserClient = (userId: string, id = `socket-${userId}`) => {
      const client = {
        id,
        connected: true,
        handshake: { auth: { token: `token-${userId}` }, query: {} },
        data: {},
        ...roomMembership(id),
        emit: jest.fn(),
        to: jest.fn().mockReturnValue({ emit }),
        disconnect: jest.fn(() => {
          client.connected = false;
        }),
      };
      return client as unknown as Socket;
    };

    const connect = async (
      userId: string,
      partnerIds: string[],
      id?: string,
    ) => {
      mockPairsRepository.getPartnerIds.mockResolvedValueOnce(partnerIds);
      const client = makeUserClient(userId, id);
      await gateway.handleConnection(client);
      return client;
    };

    // The presence events that the server sent, with their rooms.
    const sent = () =>
      serverEmit.mock.calls.map((call, i) => ({
        rooms: server.to.mock.calls[i][0],
        event: call[0],
        payload: call[1],
      }));

    beforeEach(() => {
      mockJwtService.verifyAsync.mockImplementation(async (token: string) => ({
        id: token.replace("token-", ""),
        typ: "access",
      }));
      mockUsersRepository.findById.mockImplementation(async (id: string) => ({
        id,
      }));
      server = { to: jest.fn(), emit: jest.fn(), in: jest.fn() };
      server.to.mockReturnValue({ emit: serverEmit });
      server.in.mockReturnValue({ socketsLeave });
      gateway.server = server as unknown as Server;
    });

    it("should emit user-online only to the partner rooms on connect", async () => {
      await connect(memberId, [otherMemberId, thirdUserId]);

      expect(mockPairsRepository.getPartnerIds).toHaveBeenCalledWith(memberId);
      expect(sent()).toEqual([
        {
          rooms: [`user:${otherMemberId}`, `user:${thirdUserId}`],
          event: "user-online",
          payload: { userId: memberId },
        },
      ]);
      expect(server.emit).not.toHaveBeenCalled();
    });

    it("should send online-users with the online partner ids only", async () => {
      await connect(otherMemberId, [memberId]);
      await connect(fourthUserId, []);

      const client = await connect(memberId, [otherMemberId, thirdUserId]);

      expect(client.emit).toHaveBeenCalledWith("online-users", [otherMemberId]);
    });

    it("should emit nothing and send an empty online-users list to a user with no pair", async () => {
      await connect(fourthUserId, []);

      const client = await connect(memberId, []);

      expect(server.to).not.toHaveBeenCalled();
      expect(server.emit).not.toHaveBeenCalled();
      expect(client.emit).toHaveBeenCalledWith("online-users", []);
    });

    it("should log an error and disconnect when the partner lookup fails at connect", async () => {
      mockPairsRepository.getPartnerIds.mockRejectedValueOnce(
        new TypeError("lookup failed for user-1"),
      );
      const errorLog = jest
        .spyOn(Logger.prototype, "error")
        .mockImplementation(() => undefined);
      const client = makeUserClient(memberId);

      await gateway.handleConnection(client);

      expect(errorLog).toHaveBeenCalledWith(
        "Socket handshake: the partner lookup failed (TypeError)",
      );
      expect(client.disconnect).toHaveBeenCalled();
      expect(client.join).not.toHaveBeenCalled();
      expect(client.emit).not.toHaveBeenCalled();
      expect(gateway.isUserOnline(memberId)).toBe(false);
      expect(server.to).not.toHaveBeenCalled();
      expect(server.emit).not.toHaveBeenCalled();
      errorLog.mockRestore();
    });

    it("should read the partners again on disconnect and send user-offline to their rooms", async () => {
      const client = await connect(memberId, []);
      mockPairsRepository.getPartnerIds.mockResolvedValueOnce([thirdUserId]);

      await gateway.handleDisconnect(client);

      expect(mockPairsRepository.getPartnerIds).toHaveBeenCalledTimes(2);
      expect(gateway.isUserOnline(memberId)).toBe(false);
      expect(sent()).toEqual([
        {
          rooms: [`user:${thirdUserId}`],
          event: "user-offline",
          payload: { userId: memberId },
        },
      ]);
      expect(server.emit).not.toHaveBeenCalled();
    });

    it("should send no user-offline while another socket of the user is open", async () => {
      const first = await connect(memberId, [otherMemberId], "socket-a");
      await connect(memberId, [otherMemberId], "socket-b");
      serverEmit.mockClear();
      server.to.mockClear();

      await gateway.handleDisconnect(first);

      expect(mockPairsRepository.getPartnerIds).toHaveBeenCalledTimes(2);
      expect(gateway.isUserOnline(memberId)).toBe(true);
      expect(serverEmit).not.toHaveBeenCalled();
    });

    it("should remove the user from presence and send nothing when the partner lookup fails at disconnect", async () => {
      const client = await connect(memberId, [otherMemberId]);
      serverEmit.mockClear();
      server.to.mockClear();
      mockPairsRepository.getPartnerIds.mockRejectedValueOnce(
        new TypeError("lookup failed for user-1"),
      );
      const errorLog = jest
        .spyOn(Logger.prototype, "error")
        .mockImplementation(() => undefined);

      await gateway.handleDisconnect(client);

      expect(errorLog).toHaveBeenCalledWith(
        "Socket disconnect: the partner lookup failed (TypeError)",
      );
      expect(gateway.isUserOnline(memberId)).toBe(false);
      expect(gateway.getOnlineUsers()).toEqual([]);
      expect(serverEmit).not.toHaveBeenCalled();
      errorLog.mockRestore();
    });

    it("should send no user-offline when the user connected again during the partner lookup", async () => {
      const first = await connect(memberId, [otherMemberId], "socket-a");
      serverEmit.mockClear();
      server.to.mockClear();
      let resolvePartners!: (ids: string[]) => void;
      mockPairsRepository.getPartnerIds.mockReturnValueOnce(
        new Promise(resolve => {
          resolvePartners = resolve;
        }),
      );

      const disconnecting = gateway.handleDisconnect(first);
      await connect(memberId, [otherMemberId], "socket-b");
      resolvePartners([otherMemberId]);
      await disconnecting;

      expect(gateway.isUserOnline(memberId)).toBe(true);
      expect(sent().map(({ event }) => event)).toEqual(["user-online"]);
    });

    describe("notifyPairPresence", () => {
      it("should send each online member user-online for the other", async () => {
        await connect(memberId, []);
        await connect(otherMemberId, []);

        gateway.notifyPairPresence(memberId, otherMemberId);

        expect(sent()).toEqual([
          {
            rooms: [`user:${memberId}`],
            event: "user-online",
            payload: { userId: otherMemberId },
          },
          {
            rooms: [`user:${otherMemberId}`],
            event: "user-online",
            payload: { userId: memberId },
          },
        ]);
        expect(server.emit).not.toHaveBeenCalled();
      });

      it("should send nothing when one member is offline", async () => {
        await connect(memberId, []);

        gateway.notifyPairPresence(memberId, otherMemberId);

        expect(serverEmit).not.toHaveBeenCalled();
        expect(server.emit).not.toHaveBeenCalled();
      });
    });

    describe("notifyPairEnded", () => {
      it("should send each member user-offline for the other", () => {
        gateway.notifyPairEnded(mockPair.id, memberId, otherMemberId);

        expect(sent()).toEqual([
          {
            rooms: [`user:${memberId}`],
            event: "user-offline",
            payload: { userId: otherMemberId },
          },
          {
            rooms: [`user:${otherMemberId}`],
            event: "user-offline",
            payload: { userId: memberId },
          },
        ]);
        expect(server.emit).not.toHaveBeenCalled();
      });

      it("should remove every socket from the pair room after the presence events", () => {
        gateway.notifyPairEnded(mockPair.id, memberId, otherMemberId);

        expect(server.in).toHaveBeenCalledWith(`pair:${mockPair.id}`);
        expect(socketsLeave).toHaveBeenCalledWith(`pair:${mockPair.id}`);
        expect(socketsLeave.mock.invocationCallOrder[0]).toBeGreaterThan(
          serverEmit.mock.invocationCallOrder[1],
        );
      });
    });
  });
});
