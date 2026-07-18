import axios, { type AxiosRequestConfig } from 'axios'

// 응답 인터셉터가 { success, data } 봉투를 벗겨 data만 반환하므로, 실제 런타임 동작에 맞춰
// get/post/delete가 AxiosResponse<T>가 아니라 T를 바로 반환하는 것으로 타입을 선언한다.
interface ApiClient {
  get<T>(url: string, config?: AxiosRequestConfig): Promise<T>
  post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>
  delete<T>(url: string, config?: AxiosRequestConfig): Promise<T>
}

const rawClient = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  timeout: 10000,
})

// 서버 응답은 { success, data } | { success: false, error: { message, code } } 형태
rawClient.interceptors.response.use(
  (response) => response.data.data,
  (error) => {
    const message = error.response?.data?.error?.message
    if (message) error.message = message
    return Promise.reject(error)
  },
)

const apiClient = rawClient as unknown as ApiClient

export default apiClient
