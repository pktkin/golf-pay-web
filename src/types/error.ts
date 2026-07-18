// api/client.ts 인터셉터가 서버 에러 메시지를 error.message에 그대로 실어 보내므로,
// 스토어에서는 AxiosError 전체를 모델링하지 않고 실제로 읽는 부분만 타입으로 남긴다.
export interface ApiError {
  message?: string
}
