import {
  addKeyQuestionRequestContract,
  addTimelineEventRequestContract,
  changeStoryFileSlugRequestContract,
  createStoryFileRequestContract,
  listStoryFilesQueryContract,
  moveTimelineEventRequestContract,
  reorderKeyQuestionsRequestContract,
  storyFileOptionsQueryContract,
  storyFileSlugCheckQueryContract,
  updateKeyQuestionRequestContract,
  updateStoryFileRequestContract,
  updateTimelineEventRequestContract,
} from "@/shared/contracts/story-files.contract";
import type { CreateStoryFile } from "../application/create-story-file.use-case";
import type { DeleteStoryFile } from "../application/delete-story-file.use-case";
import type { GetStoryFileForEditing } from "../application/get-story-file.use-case";
import type { AddKeyQuestion, DeleteKeyQuestion, ReorderKeyQuestions, UpdateKeyQuestion } from "../application/key-questions.use-cases";
import type { ListStoryFileOptions, ListStoryFilesForDashboard } from "../application/list-story-files.use-case";
import type { ChangeStoryFileSlug, CheckStoryFileSlug } from "../application/story-file-slug.use-cases";
import type { CloseStoryFile, MakeStoryFilePublic, ReopenStoryFile, RetryStoryFileRefresh } from "../application/story-file-status.use-cases";
import type { StoryFileEditorView } from "../application/story-file-views";
import type { AddTimelineEvent, DeleteTimelineEvent, MoveTimelineEvent, UpdateTimelineEvent } from "../application/timeline.use-cases";
import type { UpdateStoryFile } from "../application/update-story-file.use-case";
import {
  actorRoute,
  type EventContext,
  type FileContext,
  noContent,
  ok,
  parseEventParams,
  parseFileParams,
  parseQuestionParams,
  type QuestionContext,
  queryOf,
  readJson,
  type Resolver,
} from "./route-helpers";

/** Story files API (spec 05 §5). Every route needs a full session; writes check the Origin. */

const withWarnings = (view: StoryFileEditorView, status = 200) => ok(view, { warnings: view.warnings }, status);

/** GET /api/story-files */
export function createListStoryFilesHandler(getUseCase: () => ListStoryFilesForDashboard, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => {
      const result = await getUseCase().execute(actor, listStoryFilesQueryContract.parse(queryOf(request)));
      return ok(result.items, result.meta);
    },
    { write: false },
  );
}

/** POST /api/story-files: a new draft. */
export function createCreateStoryFileHandler(getUseCase: () => CreateStoryFile, getResolver: Resolver) {
  return actorRoute<unknown>(
    getResolver,
    async (actor, request) => withWarnings(await getUseCase().execute(actor, createStoryFileRequestContract.parse(await readJson(request))), 201),
    { write: true },
  );
}

/** GET /api/story-files/options: the editor's picker. */
export function createStoryFileOptionsHandler(getUseCase: () => ListStoryFileOptions, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, storyFileOptionsQueryContract.parse(queryOf(request)))), {
    write: false,
  });
}

/** GET /api/story-files/slug-check */
export function createCheckStoryFileSlugHandler(getUseCase: () => CheckStoryFileSlug, getResolver: Resolver) {
  return actorRoute<unknown>(getResolver, async (actor, request) => ok(await getUseCase().execute(actor, storyFileSlugCheckQueryContract.parse(queryOf(request)))), {
    write: false,
  });
}

/** GET /api/story-files/[id] */
export function createGetStoryFileHandler(getUseCase: () => GetStoryFileForEditing, getResolver: Resolver) {
  return actorRoute<FileContext>(getResolver, async (actor, _request, context) => ok(await getUseCase().execute(actor, (await parseFileParams(context)).id)), {
    write: false,
  });
}

/** PATCH /api/story-files/[id]: changed text fields and image. */
export function createUpdateStoryFileHandler(getUseCase: () => UpdateStoryFile, getResolver: Resolver) {
  return actorRoute<FileContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = await parseFileParams(context);
      return withWarnings(await getUseCase().execute(actor, id, updateStoryFileRequestContract.parse(await readJson(request))));
    },
    { write: true },
  );
}

/** DELETE /api/story-files/[id]: drafts that were never public; needs files and delete. */
export function createDeleteStoryFileHandler(getUseCase: () => DeleteStoryFile, getResolver: Resolver) {
  return actorRoute<FileContext>(
    getResolver,
    async (actor, _request, context) => {
      await getUseCase().execute(actor, (await parseFileParams(context)).id);
      return noContent();
    },
    { write: true },
  );
}

/** PUT /api/story-files/[id]/slug */
export function createChangeStoryFileSlugHandler(getUseCase: () => ChangeStoryFileSlug, getResolver: Resolver) {
  return actorRoute<FileContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = await parseFileParams(context);
      return ok(await getUseCase().execute(actor, id, changeStoryFileSlugRequestContract.parse(await readJson(request))));
    },
    { write: true },
  );
}

type StatusUseCase = MakeStoryFilePublic | CloseStoryFile | ReopenStoryFile | RetryStoryFileRefresh;

/** POST /api/story-files/[id]/make-public, /close, /reopen and /refresh. */
export function createStoryFileStatusHandler(getUseCase: () => StatusUseCase, getResolver: Resolver) {
  return actorRoute<FileContext>(getResolver, async (actor, _request, context) => withWarnings(await getUseCase().execute(actor, (await parseFileParams(context)).id)), {
    write: true,
  });
}

/** POST /api/story-files/[id]/timeline: a manual event. */
export function createAddTimelineEventHandler(getUseCase: () => AddTimelineEvent, getResolver: Resolver) {
  return actorRoute<FileContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = await parseFileParams(context);
      return ok(await getUseCase().execute(actor, id, addTimelineEventRequestContract.parse(await readJson(request))), undefined, 201);
    },
    { write: true },
  );
}

/** PATCH /api/story-files/[id]/timeline/[eventId] */
export function createUpdateTimelineEventHandler(getUseCase: () => UpdateTimelineEvent, getResolver: Resolver) {
  return actorRoute<EventContext>(
    getResolver,
    async (actor, request, context) => {
      const { id, eventId } = await parseEventParams(context);
      return ok(await getUseCase().execute(actor, id, eventId, updateTimelineEventRequestContract.parse(await readJson(request))));
    },
    { write: true },
  );
}

/** DELETE /api/story-files/[id]/timeline/[eventId]: manual events only. */
export function createDeleteTimelineEventHandler(getUseCase: () => DeleteTimelineEvent, getResolver: Resolver) {
  return actorRoute<EventContext>(
    getResolver,
    async (actor, _request, context) => {
      const { id, eventId } = await parseEventParams(context);
      await getUseCase().execute(actor, id, eventId);
      return noContent();
    },
    { write: true },
  );
}

/** POST /api/story-files/[id]/timeline/[eventId]/move: the whole timeline back. */
export function createMoveTimelineEventHandler(getUseCase: () => MoveTimelineEvent, getResolver: Resolver) {
  return actorRoute<EventContext>(
    getResolver,
    async (actor, request, context) => {
      const { id, eventId } = await parseEventParams(context);
      const { direction } = moveTimelineEventRequestContract.parse(await readJson(request));
      return ok(await getUseCase().execute(actor, id, eventId, direction));
    },
    { write: true },
  );
}

/** POST /api/story-files/[id]/questions */
export function createAddKeyQuestionHandler(getUseCase: () => AddKeyQuestion, getResolver: Resolver) {
  return actorRoute<FileContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = await parseFileParams(context);
      return ok(await getUseCase().execute(actor, id, addKeyQuestionRequestContract.parse(await readJson(request))), undefined, 201);
    },
    { write: true },
  );
}

/** PATCH /api/story-files/[id]/questions/[questionId] */
export function createUpdateKeyQuestionHandler(getUseCase: () => UpdateKeyQuestion, getResolver: Resolver) {
  return actorRoute<QuestionContext>(
    getResolver,
    async (actor, request, context) => {
      const { id, questionId } = await parseQuestionParams(context);
      return ok(await getUseCase().execute(actor, id, questionId, updateKeyQuestionRequestContract.parse(await readJson(request))));
    },
    { write: true },
  );
}

/** DELETE /api/story-files/[id]/questions/[questionId] */
export function createDeleteKeyQuestionHandler(getUseCase: () => DeleteKeyQuestion, getResolver: Resolver) {
  return actorRoute<QuestionContext>(
    getResolver,
    async (actor, _request, context) => {
      const { id, questionId } = await parseQuestionParams(context);
      await getUseCase().execute(actor, id, questionId);
      return noContent();
    },
    { write: true },
  );
}

/** PUT /api/story-files/[id]/questions/order: the full list of question ids. */
export function createReorderKeyQuestionsHandler(getUseCase: () => ReorderKeyQuestions, getResolver: Resolver) {
  return actorRoute<FileContext>(
    getResolver,
    async (actor, request, context) => {
      const { id } = await parseFileParams(context);
      const { questionIds } = reorderKeyQuestionsRequestContract.parse(await readJson(request));
      return ok(await getUseCase().execute(actor, id, questionIds));
    },
    { write: true },
  );
}
