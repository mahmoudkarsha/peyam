import { Module } from '@nestjs/common';
import { CallsCoreModule } from '../calls/calls-core.module.js';
import { PlatformController } from './platform.controller.js';

@Module({ imports: [CallsCoreModule], controllers: [PlatformController] })
export class PlatformModule {}
