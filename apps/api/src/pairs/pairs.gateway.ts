import { Logger } from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from "@nestjs/websockets";
import { Server, Socket } from "socket.io";

import { isTokenOfType, JwtPayload } from "@/auth/jwt-payload.interface";
import { User } from "@/auth/schema";
import UsersRepository from "@/auth/user.repository";

import { PairsRepository } from "./pairs.repository";
import type { PairMatch, PairRequest, PairSession } from "./schema";

@WebSocketGateway({
  cors: {
    origin: process.env.CLIENT_APP_BASE_URL || "http://localhost:3000",
    credentials: true,
  },
  namespace: "/pairs",
})
export class PairsGateway implements OnGatewayConnection, OnGatewayDisconnect {
  @WebSocketServer()
  server: Server;

  private logger = new Logger(PairsGateway.name);
  private onlineUsers = new Map<string, Set<string>>(); // userId -> Set<socketId>
  private socketToUser = new Map<string, string>(); // socketId -> userId

  constructor(
    private jwtService: JwtService,
    private pairsRepository: PairsRepository,
    private usersRepository: UsersRepository,
  ) {}

  // ==================== Connection Handling ====================

  // The token check is the first entry of the socket's queue, set before any
  // await, so a client event that arrives during the check runs after it.
  handleConnection(@ConnectedSocket() client: Socket): Promise<void> {
    return this.inOrder(client, () => this.admit(client));
  }

  private async admit(client: Socket): Promise<void> {
    try {
      // The token comes from the handshake auth only.
      const token: unknown = client.handshake.auth?.token;

      if (typeof token !== "string" || !token) {
        this.logger.warn(`Client ${client.id} connection rejected: No token`);
        client.disconnect();
        return;
      }

      // Validate token
      const userId = await this.validateToken(token);

      // A failed read is not a refused token: it is logged as an error.
      let user: User | null = null;
      if (userId) {
        try {
          user = await this.usersRepository.findById(userId);
        } catch (error) {
          const name = error instanceof Error ? error.name : "unknown error";
          this.logger.error(
            `Socket handshake: the user lookup failed (${name})`,
          );
          client.disconnect();
          return;
        }
      }

      if (!user) {
        this.logger.warn(
          `Client ${client.id} connection rejected: Invalid token`,
        );
        client.disconnect();
        return;
      }

      // Presence goes to the pair partners of the user only.
      let partnerIds: string[];
      try {
        partnerIds = await this.pairsRepository.getPartnerIds(user.id);
      } catch (error) {
        const name = error instanceof Error ? error.name : "unknown error";
        this.logger.error(
          `Socket handshake: the partner lookup failed (${name})`,
        );
        client.disconnect();
        return;
      }

      // The socket can close while the user is read; a closed socket gets no presence.
      if (!client.connected) {
        return;
      }

      // Store connection
      client.data.userId = user.id;
      this.socketToUser.set(client.id, user.id);

      if (!this.onlineUsers.has(user.id)) {
        this.onlineUsers.set(user.id, new Set());
      }
      this.onlineUsers.get(user.id)?.add(client.id);

      // Join user's personal room
      client.join(`user:${user.id}`);

      this.logger.log(
        `User ${user.id} connected (${this.onlineUsers.get(user.id)?.size} active connections)`,
      );

      // Notify the user's partners that the user is online
      this.emitPresence(user.id, true, partnerIds);

      // Send the connected user the partners that are online
      client.emit(
        "online-users",
        partnerIds.filter(id => this.onlineUsers.has(id)),
      );
    } catch (error) {
      this.logger.error(`Connection error: ${error.message}`);
      client.disconnect();
    }
  }

  async handleDisconnect(@ConnectedSocket() client: Socket): Promise<void> {
    const userId = this.socketToUser.get(client.id);
    this.logger.log(`Client ${client.id} disconnected`);

    if (!userId) {
      return;
    }

    const userSockets = this.onlineUsers.get(userId);
    userSockets?.delete(client.id);
    this.socketToUser.delete(client.id);

    // Only the last connection of the user takes the user offline
    if (userSockets?.size !== 0) {
      return;
    }
    this.onlineUsers.delete(userId);
    this.logger.log(`User ${userId} went offline`);

    // The partners are read again: a pair can start or end while the socket is open.
    let partnerIds: string[];
    try {
      partnerIds = await this.pairsRepository.getPartnerIds(userId);
    } catch (error) {
      const name = error instanceof Error ? error.name : "unknown error";
      this.logger.error(
        `Socket disconnect: the partner lookup failed (${name})`,
      );
      return;
    }

    // A user who connected again during the read stays online.
    if (this.onlineUsers.has(userId)) {
      return;
    }
    this.emitPresence(userId, false, partnerIds);
  }

  /** The user id of a valid access token, or null for a refused token. */
  private async validateToken(token: string): Promise<string | null> {
    try {
      const payload =
        await this.jwtService.verifyAsync<Partial<JwtPayload>>(token);
      if (!isTokenOfType(payload, "access")) {
        this.logger.warn("JWT payload is not an access token");
        return null;
      }
      const userId = payload.id;
      if (typeof userId !== "string" || !userId) {
        this.logger.warn("JWT payload missing user id");
        return null;
      }
      return userId;
    } catch {
      return null;
    }
  }

  // ==================== Presence ====================

  // The handshake check and the join wait for database reads; the leave and
  // typing do not. All of them share one queue per socket, so they take effect
  // in the order they arrived, after the handshake check. Other sockets do not wait.
  private inOrder(
    client: Socket,
    work: () => Promise<void> | void,
  ): Promise<void> {
    const previous: Promise<void> = client.data.roomQueue ?? Promise.resolve();
    const run = previous.then(work);
    client.data.roomQueue = run.catch(() => undefined);
    return run;
  }

  @SubscribeMessage("join-pair")
  handleJoinPair(
    @ConnectedSocket() client: Socket,
    @MessageBody() pairId: string,
  ): Promise<void> {
    return this.inOrder(client, () => this.joinPair(client, pairId));
  }

  private async joinPair(client: Socket, pairId: string) {
    const userId: string | undefined = client.data.userId;

    let isMember = false;
    try {
      const pair =
        userId && typeof pairId === "string"
          ? await this.pairsRepository.findPairById(pairId)
          : null;
      isMember =
        !!pair &&
        !!userId &&
        (pair.user1_id === userId || pair.user2_id === userId);
    } catch {
      isMember = false;
    }

    // The socket can close while the pair is read; a closed socket joins no room.
    if (!client.connected) {
      return;
    }

    if (!isMember) {
      this.logger.warn(`User ${userId} was not admitted to pair room`);
      return;
    }

    client.join(`pair:${pairId}`);
    this.logger.log(`User ${userId} joined pair room ${pairId}`);

    // Notify other user in the pair
    client.to(`pair:${pairId}`).emit("pair-user-online", {
      userId,
      pairId,
    });
  }

  @SubscribeMessage("leave-pair")
  handleLeavePair(
    @ConnectedSocket() client: Socket,
    @MessageBody() pairId: string,
  ): Promise<void> {
    return this.inOrder(client, () => {
      const userId: string | undefined = client.data.userId;
      // A socket whose handshake was refused has no user.
      if (!userId || typeof pairId !== "string") {
        return;
      }

      const room = `pair:${pairId}`;
      const wasInRoom = client.rooms.has(room);
      client.leave(room);

      // Only a socket that was in the room tells the partner that it left.
      if (!wasInRoom) {
        return;
      }
      this.logger.log(`User ${userId} left pair room ${pairId}`);

      // Notify other user in the pair
      client.to(room).emit("pair-user-offline", {
        userId,
        pairId,
      });
    });
  }

  isUserOnline(userId: string): boolean {
    return this.onlineUsers.has(userId);
  }

  getOnlineUsers(): string[] {
    return Array.from(this.onlineUsers.keys());
  }

  /** Sends `user-online` or `user-offline` for `userId` to the rooms of the recipients. */
  private emitPresence(
    userId: string,
    isOnline: boolean,
    recipientIds: string[],
  ) {
    // socket.io sends an event with no room to every socket: no recipient, no event.
    if (recipientIds.length === 0) {
      return;
    }
    const event = isOnline ? "user-online" : "user-offline";
    this.server
      .to(recipientIds.map(id => `user:${id}`))
      .emit(event, { userId });
  }

  /**
   * After a pair is created: each member who is online gets `user-online` for
   * the other, when the other is online too.
   */
  notifyPairPresence(userAId: string, userBId: string) {
    if (!this.isUserOnline(userAId) || !this.isUserOnline(userBId)) {
      return;
    }
    this.emitPresence(userBId, true, [userAId]);
    this.emitPresence(userAId, true, [userBId]);
  }

  /**
   * After a pair is deleted: each member gets `user-offline` for the other,
   * then every socket leaves the room `pair:<pairId>`.
   */
  notifyPairEnded(pairId: string, userAId: string, userBId: string) {
    this.emitPresence(userBId, false, [userAId]);
    this.emitPresence(userAId, false, [userBId]);
    const room = `pair:${pairId}`;
    this.server.in(room).socketsLeave(room);
  }

  // ==================== Pair Request Events ====================

  notifyPairRequest(
    userId: string,
    request: PairRequest & { requester: Partial<User> },
  ) {
    this.server.to(`user:${userId}`).emit("pair-request", {
      type: "pair-request",
      data: request,
      timestamp: new Date().toISOString(),
    });

    this.logger.log(`Notified user ${userId} of pair request ${request.id}`);
  }

  notifyPairRequestResponse(
    requesterId: string,
    data: {
      request: PairRequest;
      pair?: {
        id: string;
        user1_id: string;
        user2_id: string;
        created_at: Date;
      };
      accepted: boolean;
    },
  ) {
    this.server.to(`user:${requesterId}`).emit("pair-request-response", {
      type: "pair-request-response",
      data,
      timestamp: new Date().toISOString(),
    });

    this.logger.log(
      `Notified requester ${requesterId} of request response (${data.accepted ? "accepted" : "rejected"})`,
    );
  }

  // ==================== Session Events ====================

  notifySessionCreated(
    pairId: string,
    session: PairSession,
    memberUserIds: [string, string],
  ) {
    const payload = {
      type: "session-created",
      data: { ...session, pairId },
      timestamp: new Date().toISOString(),
    };
    // One broadcast to the union of the rooms: socket.io delivers the event once
    // to a socket that is in the pair room and in a user room.
    const [userA, userB] = memberUserIds;
    this.server
      .to(`pair:${pairId}`)
      .to(`user:${userA}`)
      .to(`user:${userB}`)
      .emit("session-created", payload);

    this.logger.log(`Notified pair ${pairId} of new session ${session.id}`);
  }

  notifyFiltersProposed(pairId: string, data: { session: PairSession }) {
    this.server.to(`pair:${pairId}`).emit("filters-proposed", {
      type: "filters-proposed",
      data,
      timestamp: new Date().toISOString(),
    });

    this.logger.log(`Notified pair ${pairId} of proposed filters`);
  }

  notifyFiltersAccepted(pairId: string, data: { session: PairSession }) {
    this.server.to(`pair:${pairId}`).emit("filters-accepted", {
      type: "filters-accepted",
      data,
      timestamp: new Date().toISOString(),
    });

    this.logger.log(`Notified pair ${pairId} that filters were accepted`);
  }

  notifySessionEnded(pairId: string, session: PairSession) {
    this.server.to(`pair:${pairId}`).emit("session-ended", {
      type: "session-ended",
      data: session,
      timestamp: new Date().toISOString(),
    });

    this.logger.log(`Notified pair ${pairId} that session ended`);
  }

  // ==================== Swipe Events ====================

  notifyPartnerSwiped(
    pairId: string,
    excludeUserId: string,
    data: {
      tmdbId: number;
      direction: "left" | "right";
      userId: string;
    },
  ) {
    // Notify everyone in the pair except the user who swiped
    this.server
      .to(`pair:${pairId}`)
      .except(`user:${excludeUserId}`)
      .emit("partner-swiped", {
        type: "partner-swiped",
        data,
        timestamp: new Date().toISOString(),
      });

    this.logger.log(
      `Notified pair ${pairId} of swipe (excluding user ${excludeUserId})`,
    );
  }

  notifyMatch(pairId: string, match: PairMatch) {
    this.server.to(`pair:${pairId}`).emit("match-found", {
      type: "match-found",
      data: match,
      timestamp: new Date().toISOString(),
    });

    this.logger.log(
      `Notified pair ${pairId} of match: ${match.title} (${match.tmdb_id})`,
    );
  }

  // ==================== Match Events ====================

  notifyMatchWatchedUpdate(
    pairId: string,
    data: {
      matchId: string;
      markedWatched: boolean;
    },
  ) {
    this.server.to(`pair:${pairId}`).emit("match-watched-updated", {
      type: "match-watched-updated",
      data,
      timestamp: new Date().toISOString(),
    });

    this.logger.log(
      `Notified pair ${pairId} of match watched update (${data.matchId})`,
    );
  }

  // ==================== Typing Indicators (Optional) ====================

  @SubscribeMessage("typing")
  handleTyping(
    @ConnectedSocket() client: Socket,
    @MessageBody() data: { pairId: string; isTyping: boolean },
  ): Promise<void> {
    return this.inOrder(client, () => {
      const userId: string | undefined = client.data.userId;
      // A socket whose handshake was refused has no user.
      if (!userId) {
        return;
      }

      // Only a socket in the pair room sends typing to that room.
      const pairId = data?.pairId;
      if (typeof pairId !== "string" || !client.rooms.has(`pair:${pairId}`)) {
        return;
      }

      client.to(`pair:${pairId}`).emit("partner-typing", {
        userId,
        isTyping: data.isTyping,
      });
    });
  }
}
