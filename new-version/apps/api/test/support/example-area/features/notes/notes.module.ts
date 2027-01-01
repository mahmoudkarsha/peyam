import { MikroOrmModule } from "@mikro-orm/nestjs";
import { Module } from "@nestjs/common";
import { DbNoteRepository } from "./adapters/driven/persistence/db-note.repository.js";
import { NoteOrmModel } from "./adapters/driven/persistence/note.orm-model.js";
import { NoteSharedListener } from "./adapters/driving/events/note-shared.listener.js";
import { NoteReadingHandler } from "./adapters/driving/live/note-reading.handler.js";
import { CountReadersConsumer } from "./adapters/driving/messaging/count-readers.consumer.js";
import { NoteController } from "./adapters/driving/web/note.controller.js";
import { NoteReadersService } from "./application/note-readers.service.js";
import { NoteReadingService } from "./application/note-reading.service.js";
import { NoteService } from "./application/note.service.js";
import { NoteRepository } from "./application/ports/note.repository.js";

/** Binds every port of the notes to its adapter (DES-HEX-02c). */
@Module({
  imports: [MikroOrmModule.forFeature([NoteOrmModel])],
  controllers: [NoteController],
  providers: [
    NoteService,
    NoteReadersService,
    NoteReadingService,
    { provide: NoteRepository, useClass: DbNoteRepository },
    NoteSharedListener,
    CountReadersConsumer,
    NoteReadingHandler,
  ],
})
export class NotesModule {}
