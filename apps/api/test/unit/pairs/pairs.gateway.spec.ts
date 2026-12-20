import { JwtService } from "@nestjs/jwt";
import { Test, TestingModule } from "@nestjs/testing";
import { Server, Socket } from "socket.io";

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
  const makeClient = (userId: string | undefined, connected = true) =>
    ({
      id: "socket-1",
      connected,
      data: { userId },
      join: jest.fn(),
      to: jest.fn().mockReturnValue({ emit }),
    }) as unknown as Socket;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        PairsGateway,
        { provide: JwtService, useValue: { verifyAsync: jest.fn() } },
        { provide: PairsRepository, useValue: mockPairsRepository },
      ],
    }).compile();

    gateway = module.get(PairsGateway);
  });

  afterEach(() => {
    jest.clearAllMocks();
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
