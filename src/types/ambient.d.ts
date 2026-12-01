// Minimal ambient type declarations for third-party packages that ship no types
// and have no maintained, version-matching @types package on npm.

declare module 'marked' {
  export namespace marked {
    interface Token {
      type: string;
      raw: string;
      href?: string;
      [key: string]: unknown;
    }

    interface MarkedOptions {
      [key: string]: unknown;
    }

    function lexer(src: string, options?: MarkedOptions): Token[];

    function walkTokens(
      tokens: Token[],
      callback: (token: Token) => void,
    ): void;
  }
}
