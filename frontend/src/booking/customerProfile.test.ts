import test from 'node:test';
import assert from 'node:assert/strict';
import { getCustomerBookings, updateCustomerName } from '@shared/api';

test('customer bookings preserve separate worker progress and timestamps for each service item',async()=>{
  const originalFetch=globalThis.fetch;
  const workerStatuses=['assigned','on_the_way','arrived','work_started','work_completed'] as const;
  const booking={
    reference:'MRK-AB12CD34EF56',status:'confirmed',agreedAmount:'1250.00',amountPaid:'250.00',remainingBalance:'1000.00',
    items:workerStatuses.map((workerStatus,index)=>({
      id:`item-${index+1}`,serviceName:`Service ${index+1}`,packageName:null,status:'confirmed',
      workerStatus,workerStatusUpdatedAt:`2026-12-09T10:0${index}:00.000Z`,requestedStart:null,estimate:250,currency:'ETB',reviewSubmitted:false,
    })),
  };
  globalThis.fetch=async()=>new Response(JSON.stringify({bookings:[booking]}),{status:200,headers:{'Content-Type':'application/json'}});
  try{
    const [result]=await getCustomerBookings();
    assert.deepEqual(result.items.map(item=>item.workerStatus),workerStatuses);
    assert.deepEqual(result.items.map(item=>item.workerStatusUpdatedAt),booking.items.map(item=>item.workerStatusUpdatedAt));
    assert.equal(result.status,'confirmed');
    assert.equal(result.agreedAmount,'1250.00');
    assert.equal(result.amountPaid,'250.00');
    assert.equal(result.remainingBalance,'1000.00');
  }finally{globalThis.fetch=originalFetch;}
});

test('customer profile name update uses the authenticated self-service API',async()=>{
  const originalFetch=globalThis.fetch;
  let captured:{url:string;init?:RequestInit}|undefined;
  globalThis.fetch=async(input,init)=>{
    captured={url:String(input),init};
    return new Response(JSON.stringify({customer:{id:'customer-id',name:'Almaz Tadesse',firstName:'Almaz',lastName:'Tadesse',email:'customer@example.test',phone:'+251 911 222 333'}}),{status:200,headers:{'Content-Type':'application/json'}});
  };
  try{
    const customer=await updateCustomerName({firstName:'Almaz',lastName:'Tadesse'});
    assert.equal(captured?.url,'/api/customers/me/name');
    assert.equal(captured?.init?.method,'PATCH');
    assert.equal(captured?.init?.credentials,'include');
    assert.deepEqual(JSON.parse(String(captured?.init?.body)),{firstName:'Almaz',lastName:'Tadesse'});
    assert.equal(customer.name,'Almaz Tadesse');
  }finally{globalThis.fetch=originalFetch;}
});
