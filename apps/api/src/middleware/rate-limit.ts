export const authRateLimit = {
  max: 10,
  timeWindow: '1 minute',
  errorResponseBuilder: () => ({
    status: 'error',
    message: 'Too many login attempts. Please wait before trying again.',
  }),
}

export const strictRateLimit = {
  max: 30,
  timeWindow: '1 minute',
  errorResponseBuilder: () => ({
    status: 'error',
    message: 'Too many requests.',
  }),
}

export const standardRateLimit = {
  max: 100,
  timeWindow: '1 minute',
  errorResponseBuilder: () => ({
    status: 'error',
    message: 'Too many requests.',
  }),
}
