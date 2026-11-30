function errorHandler(err, req, res, next) {
  const candidateStatus = Number(err.statusCode);
  const isSafeClientError = Number.isInteger(candidateStatus)
    && candidateStatus >= 400
    && candidateStatus < 500
    && err.expose === true
    && typeof err.message === 'string'
    && err.message.trim().length > 0;

  const statusCode = isSafeClientError ? candidateStatus : 500;
  const message = isSafeClientError ? err.message : (
    statusCode === 500 ? 'Internal server error' : 'Request failed'
  );

  if (statusCode >= 500) {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message
  });
}

module.exports = errorHandler;
