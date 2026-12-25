import type { CourseDetail, CourseInput } from './types';

/** The update body for a course, from its current detail plus changes (PUT replaces every field). */
export function courseInput(c: CourseDetail, changes: Partial<CourseInput> = {}): CourseInput {
  return {
    title: c.title,
    description: c.description,
    thumbnailUrl: c.thumbnailUrl,
    videoUrl: c.videoUrl,
    premium: c.premium,
    price: Number(c.price),
    categoryIds: c.categories.map((x) => x.id),
    tags: c.tags,
    published: c.published,
    ...changes,
  };
}
