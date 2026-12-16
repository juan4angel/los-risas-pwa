import {describe,expect,it,vi} from 'vitest';
import {allowRoles,requireApproved} from '../backend/middleware/authorize.js';

function response(){
  return {statusCode:200,body:null,status(code){this.statusCode=code;return this;},json(body){this.body=body;return this;}};
}
describe('Autorización de Los Risas',()=>{
  it('mantiene fuera a una cuenta pendiente',()=>{
    const res=response(),next=vi.fn();
    requireApproved({user:{id:'u1',accountStatus:'pending',isApproved:false,isActive:true}},res,next);
    expect(res.statusCode).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_PENDING');
    expect(next).not.toHaveBeenCalled();
  });
  it.each(['blocked','rejected'])('deniega una cuenta %s',status=>{
    const res=response(),next=vi.fn();
    requireApproved({user:{id:'u1',accountStatus:status,isApproved:false,isActive:false}},res,next);
    expect(res.statusCode).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_NO_ACCESS');
    expect(next).not.toHaveBeenCalled();
  });
  it('permite una cuenta activa aprobada por el servidor',()=>{
    const res=response(),next=vi.fn();
    requireApproved({user:{id:'u1',accountStatus:'active',isApproved:true,isActive:true}},res,next);
    expect(next).toHaveBeenCalledOnce();
  });
  it('devuelve 403 a un miembro que intenta entrar en administración',()=>{
    const res=response(),next=vi.fn();
    allowRoles('fundador')({user:{id:'u2',role:'familiar'}},res,next);
    expect(res.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });
  it('permite administración solo al rol fundador',()=>{
    const res=response(),next=vi.fn();
    allowRoles('fundador')({user:{id:'f1',role:'fundador'}},res,next);
    expect(next).toHaveBeenCalledOnce();
  });
});
