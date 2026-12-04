import { API_ENDPOINTS } from "@/shared/api/endpoints";
import { httpClient } from "@/shared/api/http-client";
import type { ApiResponse } from "@/shared/contracts/api-envelope";
import type {
  AddKeyQuestionRequestDto,
  AddTimelineEventRequestDto,
  ChangeStoryFileSlugRequestDto,
  CreateStoryFileRequestDto,
  StoryFileEditorViewDto,
  StoryFileListItemDto,
  StoryFileSlugCheckDto,
  UpdateKeyQuestionRequestDto,
  UpdateStoryFileRequestDto,
  UpdateTimelineEventRequestDto,
} from "@/shared/contracts/story-files.contract";

export type StoryFileStatusFilter = "draft" | "active" | "closed";
export type StoryFileFilters = { status?: StoryFileStatusFilter; q?: string; page: number; pageSize: number };
export type StoryFilePage = { items: StoryFileListItemDto[]; meta: { page: number; pageSize: number; total: number; activeCount: number } };
/** A file and the warnings the server sent with it (e.g. more than 6 active files). */
export type FileWithWarnings = { file: StoryFileEditorViewDto; warnings: string[] };

type FileResponse = ApiResponse<StoryFileEditorViewDto, { warnings?: string[] }>;
const withWarnings = (response: { data: FileResponse }): FileWithWarnings => ({ file: response.data.data, warnings: response.data.meta?.warnings ?? [] });

/** Every story-files API call of the dashboard (spec 05 §8). */
export const storyFilesService = {
  async list(filters: StoryFileFilters): Promise<StoryFilePage> {
    const params = { page: filters.page, pageSize: filters.pageSize, ...(filters.status ? { status: filters.status } : {}), ...(filters.q ? { q: filters.q } : {}) };
    const response = await httpClient.get<ApiResponse<StoryFileListItemDto[], StoryFilePage["meta"]>>(API_ENDPOINTS.storyFiles.list, { params });
    return { items: response.data.data, meta: response.data.meta ?? { page: 1, pageSize: filters.pageSize, total: response.data.data.length, activeCount: 0 } };
  },

  async get(id: string): Promise<StoryFileEditorViewDto> {
    const response = await httpClient.get<FileResponse>(API_ENDPOINTS.storyFiles.detail(id));
    return response.data.data;
  },

  async create(payload: CreateStoryFileRequestDto): Promise<FileWithWarnings> {
    return withWarnings(await httpClient.post<FileResponse>(API_ENDPOINTS.storyFiles.list, payload));
  },

  async update(id: string, payload: UpdateStoryFileRequestDto): Promise<FileWithWarnings> {
    return withWarnings(await httpClient.patch<FileResponse>(API_ENDPOINTS.storyFiles.detail(id), payload));
  },

  async changeSlug(id: string, payload: ChangeStoryFileSlugRequestDto): Promise<FileWithWarnings> {
    return withWarnings(await httpClient.put<FileResponse>(API_ENDPOINTS.storyFiles.slug(id), payload));
  },

  async checkSlug(slug: string, fileId?: string): Promise<StoryFileSlugCheckDto> {
    const response = await httpClient.get<ApiResponse<StoryFileSlugCheckDto>>(API_ENDPOINTS.storyFiles.slugCheck, { params: { slug, ...(fileId ? { fileId } : {}) } });
    return response.data.data;
  },

  async changeStatus(id: string, action: "makePublic" | "close" | "reopen" | "refresh"): Promise<FileWithWarnings> {
    return withWarnings(await httpClient.post<FileResponse>(API_ENDPOINTS.storyFiles[action](id)));
  },

  async remove(id: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.storyFiles.detail(id));
  },

  async addEvent(id: string, payload: AddTimelineEventRequestDto): Promise<void> {
    await httpClient.post(API_ENDPOINTS.storyFiles.timeline(id), payload);
  },

  async updateEvent(id: string, eventId: string, payload: UpdateTimelineEventRequestDto): Promise<void> {
    await httpClient.patch(API_ENDPOINTS.storyFiles.timelineEvent(id, eventId), payload);
  },

  async moveEvent(id: string, eventId: string, direction: "up" | "down"): Promise<void> {
    await httpClient.post(API_ENDPOINTS.storyFiles.moveTimelineEvent(id, eventId), { direction });
  },

  async removeEvent(id: string, eventId: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.storyFiles.timelineEvent(id, eventId));
  },

  async addQuestion(id: string, payload: AddKeyQuestionRequestDto): Promise<void> {
    await httpClient.post(API_ENDPOINTS.storyFiles.questions(id), payload);
  },

  async updateQuestion(id: string, questionId: string, payload: UpdateKeyQuestionRequestDto): Promise<void> {
    await httpClient.patch(API_ENDPOINTS.storyFiles.question(id, questionId), payload);
  },

  async reorderQuestions(id: string, questionIds: string[]): Promise<void> {
    await httpClient.put(API_ENDPOINTS.storyFiles.questionOrder(id), { questionIds });
  },

  async removeQuestion(id: string, questionId: string): Promise<void> {
    await httpClient.delete(API_ENDPOINTS.storyFiles.question(id, questionId));
  },
};
