const hierarchy={infantil:0,familiar:1,administrador:2,fundador:3};
export function allowRoles(...roles){return(req,res,next)=>{if(!req.user||!roles.includes(req.user.role))return res.status(403).json({error:'No tienes permiso para realizar esta acción.'});next();};}
export function minimumRole(role){return(req,res,next)=>{if(!req.user||(hierarchy[req.user.role]??-1)<(hierarchy[role]??99))return res.status(403).json({error:'Permisos insuficientes.'});next();};}
export function requireApproved(req,res,next){
  if(!req.user)return res.status(401).json({error:'Necesitas iniciar sesión.'});
  const status=req.user.accountStatus||(req.user.isApproved===true?'active':'pending');
  if(status!=='active'||req.user.isActive===false||req.user.isApproved===false)return res.status(403).json({
    error:status==='pending'?'Tu cuenta está pendiente de aprobación.':'Tu cuenta no tiene acceso. Habla con el administrador.',
    code:status==='pending'?'ACCOUNT_PENDING':'ACCOUNT_NO_ACCESS'
  });
  return next();
}
export function requirePasswordChange(req,res,next){
  if(req.user?.forcePasswordChange&&req.path!=='/auth/change-password')
    return res.status(403).json({error:'Antes de continuar, cambia la contraseña temporal.',code:'PASSWORD_CHANGE_REQUIRED'});
  return next();
}
