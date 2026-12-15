export function notFound(req, res) {
  res.status(404).json({ error: 'Recurso no encontrado.' });
}
export function errorHandler(error, req, res, next) {
  console.error(error);
  if (res.headersSent) return next(error);
  const status = Number(error.status) || 500;
  res.status(status).json({
    error: status >= 500 ? 'Ha ocurrido un error interno.' : error.message,
    ...(process.env.NODE_ENV !== 'production' && status >= 500 ? { detail: error.message } : {})
  });
}
