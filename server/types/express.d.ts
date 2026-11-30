declare global {
  namespace Express {
    interface Request {
      /**
       * Corpo bruto capturado pelo callback verify do express.json().
       * Mantido como Buffer para que assinaturas HMAC-SHA256 sejam calculadas
       * sobre os bytes originais recebidos, sem conversao ou reserializacao.
       */
      rawBody?: Buffer;
    }
  }
}

export {};
