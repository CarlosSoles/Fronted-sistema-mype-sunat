import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it, vi } from 'vitest';
import { ConfigurationHub } from '@/modules/invoices/components/ConfigurationHub';
import { ConfigurationMenuLink } from '@/components/layout/ConfigurationMenuLink';
import { Sidebar } from '@/components/layout/Sidebar';
import { CommandPalette } from '@/components/layout/CommandPalette';
import InvoicesDashboardPage from '@/modules/invoices/pages/InvoicesDashboardPage';
import { permissionsApi } from '@/modules/auth/services/permissionsApi';
import { invoicesApi } from '@/modules/invoices/services/invoicesApi';
import { useAuthStore } from '@/stores/authStore';
import { apiClient } from '@/lib/axios';
import { serverSnapshot } from '../../../fixtures/permissionsServer';
vi.mock('@/lib/axios',()=>({apiClient:{get:vi.fn()}}));
afterEach(()=>{cleanup();vi.restoreAllMocks();vi.clearAllMocks();useAuthStore.getState().logout();});
function mount(role:'ADMIN'|'ADMINISTRADOR'|'AUDITOR'|'OPERADOR_FACTURACION'|'CONTADOR') {useAuthStore.setState({user:{id:'actor',email:'actor@example.invalid',role}});render(<QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}})}><MemoryRouter><ConfigurationMenuLink/><ConfigurationHub/></MemoryRouter></QueryClientProvider>);}
it('el menú global y la agrupación se ocultan al no ADMIN sin consultar la API',()=>{mount('AUDITOR');expect(screen.queryByRole('link',{name:'Configuración'})).toBeNull();expect(apiClient.get).not.toHaveBeenCalled();});
it('ADMIN ve el acceso global y un error de API no muestra destinos',async()=>{vi.mocked(apiClient.get).mockRejectedValue(new Error('403'));mount('ADMIN');expect(screen.getByRole('link',{name:'Configuración'}).getAttribute('href')).toBe('/invoices/configuracion');expect((await screen.findByRole('alert')).textContent).toContain('No se pudieron leer');});
it('ADMIN recibe destinos del servidor sin duplicar pantallas',async()=>{vi.mocked(apiClient.get).mockResolvedValue({data:[{label:'Configuración de importación',path:'/customs/config'}]});mount('ADMIN');expect((await screen.findByRole('link',{name:'Configuración de importación'})).getAttribute('href')).toBe('/customs/config');});
it('alias ADMINISTRADOR conserva acceso al menú global y agrupación de configuración',async()=>{
 vi.mocked(apiClient.get).mockResolvedValue({data:[{label:'Series M1',path:'/invoices/configuracion'}]});
 mount('ADMINISTRADOR');
 expect(screen.getByRole('link',{name:'Configuración'}).getAttribute('href')).toBe('/invoices/configuracion');
 expect((await screen.findByRole('link',{name:'Series M1'})).getAttribute('href')).toBe('/invoices/configuracion');
});
it.each([['OPERADOR_FACTURACION',false],['CONTADOR',false],['ADMIN',true],['ADMINISTRADOR',true]] as const)('panel de facturación %s visibilidad de Configuración=%s',async(role,visible)=>{
 vi.spyOn(invoicesApi,'getMetrics').mockResolvedValue({total:1,emitidos:1,aceptados:1,pendientes:0,rechazados:0,erroresRed:0,facturado:100,facturadoBruto:100,acreditado:0,debitado:0,tasaAceptacion:100,periodo:'2026-11'});
 vi.spyOn(invoicesApi,'getAlertas').mockResolvedValue({gravedadGlobal:'OK',dlq:{pendientes:0,mensaje:''},certificado:{gravedad:'OK',mensaje:''}} as never);
 useAuthStore.setState({user:{id:'actor',email:'actor@example.invalid',role}});
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
 render(<QueryClientProvider client={client}><MemoryRouter><InvoicesDashboardPage/></MemoryRouter></QueryClientProvider>);
 await screen.findByText('Resumen de facturación');
 const link=screen.queryByRole('link',{name:'Configuración'});
 expect(Boolean(link)).toBe(visible);
 if(visible)expect(link?.getAttribute('href')).toBe('/invoices/configuracion');
 client.clear();
});
it.each([['OPERADOR_FACTURACION',false],['CONTADOR',false],['ADMIN',true],['ADMINISTRADOR',true]] as const)('Sidebar y CommandPalette ocultan Configuración M1 a no ADMIN (%s -> %s)',async(role,visible)=>{
 useAuthStore.setState({user:{id:'actor',email:'actor@example.invalid',role}});
 const base=serverSnapshot();
 const menus=base.menus.map(m=>
  m.code==='MENU_INVOICES_CONFIGURACION'
   ? {...m,reservedAdmin:true,canView:true}
   : m.code==='MENU_INVOICES'||m.code==='MENU_INVOICES_DASHBOARD'||m.code==='MENU_INVOICES_LISTA'||m.code==='MENU_INVOICES_EMISION'
     ? {...m,canView:true}
     : m
 );
 vi.spyOn(permissionsApi,'mine').mockResolvedValue({
  ...base,
  role:{code:role,name:role,isSystem:true},
  menus,
 });
 const client=new QueryClient({defaultOptions:{queries:{retry:false,gcTime:0}}});
 render(<QueryClientProvider client={client}><MemoryRouter initialEntries={['/invoices/emision']}><Sidebar/><CommandPalette/></MemoryRouter></QueryClientProvider>);
 await screen.findByRole('link',{name:'Emitir Comprobante'});
 await waitFor(()=>expect(Boolean(screen.queryByRole('link',{name:'Configuración'}))).toBe(visible));
 fireEvent.keyDown(window,{key:'k',ctrlKey:true});
 const input=await screen.findByPlaceholderText('Buscar módulo o acción…');
 fireEvent.change(input,{target:{value:'Configuración'}});
 const dialog=input.closest('[role="dialog"]');
 expect(dialog).not.toBeNull();
 const items=Array.from(dialog!.querySelectorAll('button')).filter(b=>b.textContent?.includes('Configuración')&&b.textContent?.includes('Facturación UBL 2.1'));
 expect(items.length>0).toBe(visible);
 client.clear();
});
