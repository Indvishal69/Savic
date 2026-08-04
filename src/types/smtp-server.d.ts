// Type declarations for smtp-server
declare module "smtp-server" {
  import { EventEmitter } from "events";
  import { Readable } from "stream";

  interface SMTPServerOptions {
    disabledCommands?: string[];
    allowInsecureAuth?: boolean;
    authOptional?: boolean;
    size?: number;
    onRcptTo?: (address: { address: string }, session: any, callback: (err?: Error) => void) => void;
    onData?: (stream: Readable, session: any, callback: (err?: Error) => void) => void;
  }

  export class SMTPServer extends EventEmitter {
    constructor(options?: SMTPServerOptions);
    listen(port: number, host: string, callback?: () => void): void;
    close(callback?: () => void): void;
    on(event: "error", listener: (err: Error) => void): this;
  }
}
