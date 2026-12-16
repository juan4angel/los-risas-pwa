const hierarchy={infantil:0,familiar:1,administrador:2,fundador:3};
export function allowRoles(...roles){return(req,res,next)=>{if(!req.user||!roles.includes(req.user.role))return res.status(403).json({error:'No tienes permiso para realizar esta acción.'});next();};}
export function minimumRole(role){return(req,res,next)=>{if(!req.user||(hierarchy[req.user.role]??-1)<(hierarchy[role]??99))return res.status(403).json({error:'Permisos insuficientes.'});next();};}
export function requireApproved(req,res,next){
  if(!req.user)return res.status(401).json({error:'Necesitas iniciar sesión.'});
  if(req.user.accountStatus!=='active'||req.user.isApproved!==true)return res.status(403).json({
    error:req.user.accountStatus==='pending'?'Tu cuenta está pendiente de aprobación.':'Tu cuenta no tiene acceso. Habla con el administrador.',
    code:req.user.accountStatus==='pending'?'ACCOUNT_PENDING':'ACCOUNT_NO_ACCESS'
  });
  return next();
}
export function requirePasswordChange(req,res,next){
  if(req.user?.forcePasswordChange&&req.path!=='/auth/change-password')
    return res.status(403).json({error:'Antes de continuar, cambia la contraseña temporal.',code:'PASSWORD_CHANGE_REQUIRED'});
  return next();
}
