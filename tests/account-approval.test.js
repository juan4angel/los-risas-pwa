import { describe, expect, it, vi } from 'vitest';
import { requireApproved } from '../backend/middleware/authorize.js';

function responseMock(){
  return {
    statusCode:200,
    body:null,
    status(code){this.statusCode=code;return this;},
    json(body){this.body=body;return this;}
  };
}

describe('Acceso de cuentas Los Risas',()=>{
  it('bloquea cuentas pendientes con código identificable',()=>{
    const req={user:{id:'user-1',isApproved:false}};
    const res=responseMock();
    const next=vi.fn();
    requireApproved(req,res,next);
    expect(res.statusCode).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_PENDING');
    expect(next).not.toHaveBeenCalled();
  });

  it('permite continuar a una cuenta aprobada por el servidor',()=>{
    const req={user:{id:'user-1',isApproved:true}};
    const res=responseMock();
    const next=vi.fn();
    requireApproved(req,res,next);
    expect(next).toHaveBeenCalledOnce();
    expect(res.statusCode).toBe(200);
  });
});
