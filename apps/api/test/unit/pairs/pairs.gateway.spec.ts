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
  };

  const emit = jest.fn();
  const makeClient = (
    userId: string | undefined,
    connected = true,
    id = "socket-1",
  ) =>
    ({
      id,
      connected,
      data: { userId },
      join: jest.fn(),
      leave: jest.fn(),
      to: jest.fn().mockReturnValue({ emit }),
    }) as unknown as Socket;

  const mockJwtService = { verifyAsync: jest.fn() };
  const mockUsersRepository = { findById: jest.fn() };

  beforeEach(async () => {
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

    const makeHandshakeClient = () =>
      ({
        id: "socket-1",
        handshake: { auth: { token: "token" }, query: {} },
        data: {},
        join: jest.fn(),
        emit: jest.fn(),
        disconnect: jest.fn(),
      }) as unknown as Socket;

    beforeEach(() => {
      gateway.server = { emit: jest.fn() } as unknown as Server;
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
});
