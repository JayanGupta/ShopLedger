'use strict';
class ServiceError extends Error {
  constructor(kind, message, outcome) {
    super(message);
    this.kind = kind;
    this.outcome = outcome;
  }
}
module.exports = { ServiceError };
