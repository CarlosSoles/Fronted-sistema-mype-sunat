import { type ActionCode } from '@/modules/auth/services/actionPermissionsApi';
import { modulePermissionsApi } from '@/modules/auth/services/modulePermissionsApi';
import { permissionsApi } from '@/modules/auth/services/permissionsApi';
import { InvoiceBridgeReprocess } from '@/modules/invoices/components/InvoiceBridgeReprocess';
import { InvoiceForcedResend } from '@/modules/invoices/components/InvoiceForcedResend';
import { InvoiceWriteButton } from '@/modules/invoices/components/InvoiceWriteButton';
import { useInvoiceWritePermission } from '@/modules/invoices/hooks/useInvoiceWritePermission';
import InvoiceEmissionPage from '@/modules/invoices/pages/InvoiceEmissionPage';
import { useAuthStore } from '@/stores/authStore';
import { QueryClient,QueryClientProvider } from '@tanstack/react-query';
import { cleanup,fireEvent,render,renderHook,screen,waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach,beforeEach,expect,it,vi } from 'vitest';
import { TEST_ACTIONS as ACTIONS_PERMISOS,serverSnapshot } from '../../../fixtures/permissionsServer';
vi.mock('@/lib/axios',()=>({apiClient:{get:vi.fn(async(url:string)=>({data:url.includes('/invoices/config')?{series:[{document_type:'01',series:'F001',is_active:true}]}:[]})),post:vi.fn()}}));
vi.mock('@/modules/invoices/services/inventoryProductsApi',()=>({cargarProductosAlmacen:vi.fn(async()=>[])}));
const clients:QueryClient[]=[];
function wrapper(){const q=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});clients.push(q);return {q,Wrapper:({children}:{children:ReactNode})=><MemoryRouter><QueryClientProvider client={q}>{children}</QueryClientProvider></MemoryRouter>};}
const actions=(allowed:boolean)=>ACTIONS_PERMISOS.map(([actionCode])=>({role:'ADMIN',actionCode,allowed,available:true}));
beforeEach(()=>{
 useAuthStore.setState({user:{id:'admin',email:'admin@example.invalid',role:'ADMIN',companyId:'empresa'},activeCompany:null});
 vi.mocked(modulePermissionsApi.mine).mockResolvedValue([{role:'ADMIN',moduleCode:'M1',canView:true,canWrite:true}]);
 vi.mocked(permissionsApi.mine).mockResolvedValue({...serverSnapshot(),actions:actions(false)});
});
afterEach(()=>{cleanup();localStorage.clear();clients.splice(0).forEach(q=>q.clear());vi.resetAllMocks();useAuthStore.setState({user:null,activeCompany:null});});
it.each(['pagina'])('%s: fecha readonly con explicación, sin modificar el día del borrador',async ()=>{
 const {Wrapper}=wrapper();render(<InvoiceEmissionPage/>,{wrapper:Wrapper});
 const input=screen.getByLabelText('Fecha de emisión') as HTMLInputElement;
 await screen.findByText(/La fecha de emisión es de solo lectura/);expect(input.readOnly).toBe(true);
 const original=input.value;fireEvent.change(input,{target:{value:'2020-01-01'}});expect(input.value).toBe(original);
 expect(input.getAttribute('aria-describedby')).toBeTruthy();
});
it('la concesión del servidor permite modificar la fecha para el operador',async()=>{
 useAuthStore.setState({user:{id:'op',email:'op@example.invalid',role:'OPERADOR_FACTURACION'}});
 vi.mocked(modulePermissionsApi.mine).mockResolvedValue([{role:'OPERADOR_FACTURACION',moduleCode:'M1',canView:true,canWrite:true}]);
 vi.mocked(permissionsApi.mine).mockResolvedValue({...serverSnapshot(),actions:[{role:'OPERADOR_FACTURACION',actionCode:'INVOICE_EDIT_ISSUE_DATE',allowed:true}]});
 const {Wrapper}=wrapper();render(<InvoiceEmissionPage/>,{wrapper:Wrapper});
 await waitFor(()=>expect((screen.getByLabelText('Fecha de emisión') as HTMLInputElement).readOnly).toBe(false));
});
it('error de acciones mantiene fecha readonly y muestra la explicación',async()=>{
 vi.mocked(permissionsApi.mine).mockRejectedValue(new Error('fallo de red'));
 const {Wrapper}=wrapper();render(<InvoiceEmissionPage/>,{wrapper:Wrapper});await screen.findByText(/No se pudo consultar el permiso/);expect((screen.getByLabelText('Fecha de emisión') as HTMLInputElement).readOnly).toBe(true);
});
it.each(['INVOICE_FORCE_RESEND','INVOICE_RESOLVE_DLQ','INVOICE_REPROCESS_BRIDGE'] as ActionCode[])('botón %s respeta acción, escritura y sus condiciones previas',async action=>{
 const {Wrapper,q}=wrapper();const onClick=vi.fn();render(<InvoiceWriteButton action={action} onClick={onClick}>Operar</InvoiceWriteButton>,{wrapper:Wrapper});
 await waitFor(()=>expect(permissionsApi.mine).toHaveBeenCalled());const button=screen.getByRole('button',{name:'Operar'}) as HTMLButtonElement;
 expect(button.disabled).toBe(true);fireEvent.click(button);expect(onClick).not.toHaveBeenCalled();
 vi.mocked(permissionsApi.mine).mockResolvedValue({...serverSnapshot(),actions:actions(true)});await q.invalidateQueries({queryKey:['permissions-me']});
 await waitFor(()=>expect(button.disabled).toBe(false));fireEvent.click(button);expect(onClick).toHaveBeenCalledTimes(1);
});
it('una matriz M1 denegada bloquea ADMIN y se conserva el rol exigido por los endpoints',async()=>{
 vi.mocked(permissionsApi.mine).mockResolvedValue({...serverSnapshot(),modules:[{role:'ADMIN',moduleCode:'M1',canView:true,canWrite:false}]});
 const {Wrapper}=wrapper();const h=renderHook(()=>useInvoiceWritePermission(),{wrapper:Wrapper});await waitFor(()=>expect(permissionsApi.mine).toHaveBeenCalled());expect(h.result.current).toBe(false);
});
 it('reenvío forzado y puente mantienen ADMIN/estado y añaden la acción',async()=>{
  const {Wrapper}=wrapper();render(<><InvoiceForcedResend id="i" incierto/><InvoiceBridgeReprocess id="i" estado="ACEPTADO"/></>,{wrapper:Wrapper});
  fireEvent.change(await screen.findByLabelText('Motivo del reenvío forzado'),{target:{value:'Decisión registrada'}});
  fireEvent.click(screen.getByRole('checkbox',{name:/Confirmo explícitamente/}));
  await waitFor(()=>expect(permissionsApi.mine).toHaveBeenCalled());
  expect((screen.getByRole('button',{name:'Autorizar reenvío forzado'}) as HTMLButtonElement).disabled).toBe(true);
  expect((screen.getByRole('button',{name:'Reprocesar puente'}) as HTMLButtonElement).disabled).toBe(true);
 });
 it('retomar un borrador local sin permiso de fecha conserva el día de hoy en Lima y mantiene solo lectura visual',async()=>{
  useAuthStore.setState({user:{id:'op',email:'op@example.invalid',role:'OPERADOR_FACTURACION',companyId:'empresa'},activeCompany:{tenantId:'empresa',ruc:'20601012341',razonSocial:'EMPRESA'}});
  vi.mocked(modulePermissionsApi.mine).mockResolvedValue([{role:'OPERADOR_FACTURACION',moduleCode:'M1',canView:true,canWrite:true}]);
  vi.mocked(permissionsApi.mine).mockResolvedValue({...serverSnapshot(),role:{code:'OPERADOR_FACTURACION',name:'Operador',isSystem:true},actions:[{role:'OPERADOR_FACTURACION',actionCode:'INVOICE_EDIT_ISSUE_DATE',allowed:false,available:true}]});
  localStorage.setItem('m1:emision:v1:empresa:op',JSON.stringify({
   version:1,
   savedAt:'2020-01-01T12:00:00Z',
   data:{
    tipo:'01',serie:'F001',fecha:'2020-01-01',almacen:'ALM01',
    clienteDoc:'20100070970',clienteRazonSocial:'CLIENTE S.A.C.',clienteDireccion:'JR LIMA 1',clienteSeleccionado:null,
    items:[{clave:'1',codigo:'P1',descripcion:'Prod',unidad:'NIU',cantidad:1,valorUnitario:100,afectacion:'GRAVADA',descuento:null}],
    descuentoGlobal:null,formaPago:'Contado',medioPago:'YAPE',cuotas:[],
    agenteRetencion:false,correccionRetencion:false,medioPagoDetraccion:'',nota:{documentoAfectado:'',tipoDocumentoAfectado:'0101',motivoCodigo:'01',motivoDescripcion:''},
   },
  }));
  const {Wrapper}=wrapper();render(<InvoiceEmissionPage/>,{wrapper:Wrapper});
  const input=screen.getByLabelText('Fecha de emisión') as HTMLInputElement;
  await screen.findByText(/La fecha de emisión es de solo lectura/);
  const hoy=input.value;
  expect(hoy).not.toBe('2020-01-01');
  expect(input.readOnly).toBe(true);
  expect(input.className).toContain('cursor-not-allowed');
  fireEvent.click(await screen.findByRole('button',{name:'Retomar borrador'}));
  await waitFor(()=>expect(screen.queryByRole('button',{name:'Retomar borrador'})).toBeNull());
  expect((screen.getByLabelText('Fecha de emisión') as HTMLInputElement).value).toBe(hoy);
 });
