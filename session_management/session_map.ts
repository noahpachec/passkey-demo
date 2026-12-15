interface Session {
    userId: string;
    createdAt: number;
    expiresAt: number;
}

class SessionStore {
    private sessions = new Map<string, Session>();
    private readonly maxSessions = 10000;
    private cleanupTimer: ReturnType<typeof setInterval>;
    private cleanupExpiredSession(): void {
        const now = Date.now();
        for (const [key, session] of this.sessions) {
            if (now >= session.expiresAt) {this.deleteSession(key);}
        }
    }

    

    constructor() {
        this.cleanupTimer = setInterval(() => {
            this.cleanupExpiredSession();
        }, 5000);
    }

    addSession(key : string, value : Session) : boolean {
        if (this.hasSession(key) || this.sessions.size >= this.maxSessions) { return false }
        this.sessions.set(key, value);
        return true;
    }

    getSession(key : string) : Session | null {

        const session = this.sessions.get(key);

        if (!session) { return null }
        
        const now = Date.now();

        if (session.expiresAt <= now) { this.deleteSession(key); return null}

        return session;
    }

    hasSession(key : string): boolean {
        return this.getSession(key) !== null
    }

    deleteSession(key : string): boolean {
        return this.sessions.delete(key)
    }

    clearSessions(): void {
        this.sessions.clear();
    }

    clearInterval() {
        clearInterval(this.cleanupTimer);
    }
} 

export default SessionStore;