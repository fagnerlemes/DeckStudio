import {defineConfig} from '@playwright/test';
import base from './playwright.fix.config';
export default defineConfig({...base,use:{...base.use,baseURL:'http://127.0.0.1:1433',storageState:{cookies:[],origins:[{origin:'http://127.0.0.1:1433',localStorage:[{name:'deck-studio-hide-guide',value:'true'}]}]}},webServer:{command:'node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 1433',url:'http://127.0.0.1:1433',reuseExistingServer:false}});
