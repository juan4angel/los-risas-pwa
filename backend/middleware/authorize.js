const hierarchy = { infantil: 0, familiar: 1, administrador: 2, fundador: 3 };

export function allowRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ error: 'No tienes permiso para realizar esta acción.' });
    }
    next();
  };
}

export function minimumRole(role) {
  return (req, res, next) => {
    if (!req.user || (hierarchy[req.user.role] ?? -1) < (hierarchy[role] ?? 99)) {
      return res.status(403).json({ error: 'Permisos insuficientes.' });
    }
    next();
  };
}

 
export function requireApproved(req, res, next) {
  if (!req.user || req.user.isApproved !== true) {
    return res.status(403).json({
      error: 'Tu solicitud está pendiente de aprobación por Juan Ángel.',
      code: 'ACCOUNT_PENDING'
    });
  }
  return next();
}
