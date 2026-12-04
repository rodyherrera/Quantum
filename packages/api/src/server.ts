/// <reference types="vite/client" />
import 'reflect-metadata';
import 'dotenv/config';
import { listen } from '@pollium/readable/app/Application';
import { createApp } from './app';

listen(createApp({ modules: import.meta.glob('./modules/*/{controllers,models,events,gateways}/*.ts') }));
