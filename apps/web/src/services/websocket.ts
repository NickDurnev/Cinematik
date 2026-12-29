import { io, Socket } from "socket.io-client";

import { WEBSOCKET_CONFIG } from "@/libs/websocket/config";
import type {
  FiltersAcceptedEvent,
  FiltersProposedEvent,
  MatchFoundEvent,
  MatchWatchedUpdateEvent,
  PairRequestEvent,
  PairRequestResponseEvent,
  PairUserOnlineEvent,
  PartnerSwipedEvent,
  SessionEvent,
  UserOnlineEvent,
  WebSocketEvent,
} from "@/types/websocket";

type EventCallback<T = unknown> = (data: WebSocketEvent<T>) => void;

export class PairsWebSocketService {
  private socket: Socket | null = null;
  private eventHandlers: Map<string, Set<EventCallback>> = new Map();
  // The token of the current socket. A second connect with the same token keeps
  // the socket that is connecting or connected.
  private token: string | null = null;
  // Pair rooms this tab is in. The server drops the rooms of a closed socket, so
  // every connect (the first one and each reconnect) joins them again.
  private joinedPairs: Set<string> = new Set();
  // The ids of the connected users. `online-users` arrives once per connect,
  // before a view that shows presence may mount, so the tab keeps the set.
  // Each change replaces the set, so a reader can compare it by reference.
  // While the tab has no connection the set is empty: the tab cannot know who
  // is online. The next connect sends `online-users` again.
  private onlineUsers: ReadonlySet<string> = new Set();
  // Readers of `onlineUsers` (usePresence). `disconnect()` keeps them: each
  // reader removes itself.
  private presenceListeners: Set<() => void> = new Set();
  // Called after each connect (the first one and each reconnect), after the
  // pair rooms are joined again. `disconnect()` keeps them: each one removes
  // itself.
  private connectListeners: Set<() => void> = new Set();

  constructor() {
    // Prevent multiple initializations
    if (typeof window === "undefined") {
      return;
    }
  }

  /**
   * Initialize and connect to WebSocket server
   * @param token JWT access token
   */
  connect(token: string): void {
    if (this.socket?.active && this.token === token) {
      return;
    }

    if (this.socket) {
      this.socket.disconnect();
    }
    this.token = token;

    const url = `${WEBSOCKET_CONFIG.url}${WEBSOCKET_CONFIG.namespace}`;

    this.socket = io(url, {
      ...WEBSOCKET_CONFIG.options,
      auth: { token },
      query: { token },
    });

    this.setupEventListeners();
    this.socket.connect();

    console.log("WebSocket connecting to:", url);
  }

  /**
   * Disconnect from WebSocket server
   */
  disconnect(): void {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.token = null;
      this.eventHandlers.clear();
      this.joinedPairs.clear();
      this.setOnlineUsers(new Set());
      console.log("WebSocket disconnected");
    }
  }

  /**
   * Check if connected
   */
  isConnected(): boolean {
    return this.socket?.connected ?? false;
  }

  /**
   * Setup default event listeners
   */
  private setupEventListeners(): void {
    if (!this.socket) {
      return;
    }

    // Connection events
    this.socket.on("connect", () => {
      console.log("WebSocket connected:", this.socket?.id);
      // The socket is connected inside this handler, so emit() sends.
      for (const pairId of this.joinedPairs) {
        this.emit("join-pair", pairId);
      }
      for (const listener of this.connectListeners) {
        listener();
      }
    });

    const socket = this.socket;
    this.socket.on("disconnect", reason => {
      console.log("WebSocket disconnected:", reason);
      // A replaced socket closes after the new one may have connected.
      if (socket === this.socket) {
        this.setOnlineUsers(new Set());
      }
    });

    // After the last reconnect attempt the socket stays active and opens no
    // connection. Close it, so that the next connect() opens a new socket; the
    // joined pairs stay for that connect. The online users are already empty:
    // the "disconnect" handler above ran when the connection closed.
    this.socket.io.on("reconnect_failed", () => {
      if (socket === this.socket) {
        socket.disconnect();
      }
    });

    this.socket.on("connect_error", error => {
      console.error("WebSocket connection error:", error);
    });

    this.socket.on("error", error => {
      console.error("WebSocket error:", error);
    });

    // Custom application events
    this.setupApplicationEvents();
  }

  /**
   * Setup application-specific event listeners
   */
  private setupApplicationEvents(): void {
    if (!this.socket) {
      return;
    }

    const events = [
      "pair-request",
      "pair-request-response",
      "session-created",
      "filters-proposed",
      "filters-accepted",
      "session-ended",
      "partner-swiped",
      "match-found",
      "match-watched-updated",
      "user-online",
      "user-offline",
      "pair-user-online",
      "pair-user-offline",
      "partner-typing",
      "online-users",
    ];

    events.forEach(event => {
      this.socket?.on(event, payload => {
        // Server may send envelope { type, data, timestamp }; unwrap so handlers receive inner data
        const data =
          payload &&
          typeof payload === "object" &&
          "data" in payload &&
          "type" in payload
            ? (payload as { data: unknown }).data
            : payload;
        this.trackPresence(event, data);
        this.notifyHandlers(event, data);
      });
    });
  }

  /**
   * Keep the set of connected users from the presence events, before the
   * handlers of the event run. A payload without string user ids is ignored.
   */
  private trackPresence(event: string, data: unknown): void {
    if (event === "online-users") {
      if (Array.isArray(data)) {
        this.setOnlineUsers(
          new Set(data.filter((id): id is string => typeof id === "string")),
        );
      }
      return;
    }
    if (event !== "user-online" && event !== "user-offline") {
      return;
    }
    const userId = (data as Partial<UserOnlineEvent> | null)?.userId;
    if (typeof userId !== "string") {
      return;
    }
    const next = new Set(this.onlineUsers);
    if (event === "user-online") {
      next.add(userId);
    } else {
      next.delete(userId);
    }
    this.setOnlineUsers(next);
  }

  private setOnlineUsers(next: ReadonlySet<string>): void {
    this.onlineUsers = next;
    for (const listener of this.presenceListeners) {
      listener();
    }
  }

  /**
   * The ids of the connected users, as the server last reported them; empty
   * while the tab has no connection
   */
  getOnlineUsers(): ReadonlySet<string> {
    return this.onlineUsers;
  }

  /**
   * Call `listener` after each change of the connected users
   * @returns Unsubscribe function
   */
  subscribePresence(listener: () => void): () => void {
    this.presenceListeners.add(listener);
    return () => {
      this.presenceListeners.delete(listener);
    };
  }

  /**
   * Call `listener` after each connect of the socket, the first one and each
   * reconnect. Events sent while the tab had no connection do not arrive later.
   * @returns Unsubscribe function
   */
  onConnect(listener: () => void): () => void {
    this.connectListeners.add(listener);
    return () => {
      this.connectListeners.delete(listener);
    };
  }

  /**
   * Subscribe to an event
   * @param event Event name
   * @param callback Callback function
   * @returns Unsubscribe function
   */
  on<T = unknown>(event: string, callback: EventCallback<T>): () => void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, new Set());
    }

    this.eventHandlers.get(event)?.add(callback as EventCallback);

    // Return unsubscribe function
    return () => {
      this.eventHandlers.get(event)?.delete(callback as EventCallback);
    };
  }

  /**
   * Emit an event to the server
   * @param event Event name
   * @param data Event data
   */
  emit(event: string, data?: unknown): void {
    if (!this.socket?.connected) {
      console.warn("Cannot emit event: WebSocket not connected");
      return;
    }

    this.socket.emit(event, data);
  }

  /**
   * Notify all handlers for an event
   */
  private notifyHandlers(event: string, data: unknown): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.forEach(handler =>
        handler({ type: event, data, timestamp: new Date().toISOString() }),
      );
    }
  }

  // ============ Pair-specific methods ============

  /**
   * Join a pair room to receive real-time updates. Before the socket connects,
   * the connect handler sends the join; it sends it again after a reconnect.
   */
  joinPair(pairId: string): void {
    this.joinedPairs.add(pairId);
    if (this.isConnected()) {
      this.emit("join-pair", pairId);
    }
  }

  /**
   * Leave a pair room
   */
  leavePair(pairId: string): void {
    this.joinedPairs.delete(pairId);
    if (this.isConnected()) {
      this.emit("leave-pair", pairId);
    }
  }

  /**
   * Send typing indicator
   */
  sendTypingIndicator(pairId: string, isTyping: boolean): void {
    this.emit("typing", { pairId, isTyping });
  }

  // ============ Event subscriptions ============

  onPairRequest(callback: EventCallback<PairRequestEvent>): () => void {
    return this.on("pair-request", callback);
  }

  onPairRequestResponse(
    callback: EventCallback<PairRequestResponseEvent>,
  ): () => void {
    return this.on("pair-request-response", callback);
  }

  onSessionCreated(callback: EventCallback<SessionEvent>): () => void {
    return this.on("session-created", callback);
  }

  onFiltersProposed(callback: EventCallback<FiltersProposedEvent>): () => void {
    return this.on("filters-proposed", callback);
  }

  onFiltersAccepted(callback: EventCallback<FiltersAcceptedEvent>): () => void {
    return this.on("filters-accepted", callback);
  }

  onSessionEnded(callback: EventCallback<SessionEvent>): () => void {
    return this.on("session-ended", callback);
  }

  onPartnerSwiped(callback: EventCallback<PartnerSwipedEvent>): () => void {
    return this.on("partner-swiped", callback);
  }

  onMatchFound(callback: EventCallback<MatchFoundEvent>): () => void {
    return this.on("match-found", callback);
  }

  onMatchWatchedUpdated(
    callback: EventCallback<MatchWatchedUpdateEvent>,
  ): () => void {
    return this.on("match-watched-updated", callback);
  }

  onUserOnline(callback: EventCallback<UserOnlineEvent>): () => void {
    return this.on("user-online", callback);
  }

  onUserOffline(callback: EventCallback<UserOnlineEvent>): () => void {
    return this.on("user-offline", callback);
  }

  onPairUserOnline(callback: EventCallback<PairUserOnlineEvent>): () => void {
    return this.on("pair-user-online", callback);
  }

  onPairUserOffline(callback: EventCallback<PairUserOnlineEvent>): () => void {
    return this.on("pair-user-offline", callback);
  }

  onPartnerTyping(
    callback: EventCallback<{ userId: string; isTyping: boolean }>,
  ): () => void {
    return this.on("partner-typing", callback);
  }

  onOnlineUsers(callback: EventCallback<string[]>): () => void {
    return this.on("online-users", callback);
  }
}

// Singleton instance
let websocketInstance: PairsWebSocketService | null = null;

export function getWebSocketService(): PairsWebSocketService {
  if (!websocketInstance) {
    websocketInstance = new PairsWebSocketService();
  }
  return websocketInstance;
}

export default getWebSocketService;
