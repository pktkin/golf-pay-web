import apiClient from '@/api/client'
import type { CourseNote } from '@/types/domain'

export function fetchCourseNotes() {
  return apiClient.get<CourseNote[]>('/course-notes')
}
