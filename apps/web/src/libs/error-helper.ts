import { isAxiosError } from "axios";

interface IApiErrorResponse {
  errors?: Array<{ message: string }>;
  message?: string | string[];
}

class ErrorHelper {
  static getMessage(error: unknown): string | null {
    if (isAxiosError<IApiErrorResponse>(error)) {
      if (error.response?.data.errors?.[0]?.message) {
        const { errors } = error.response.data;
        return errors.map(({ message }) => message).join(", ");
      }
      if (error.response?.data?.message) {
        const { message } = error.response.data;
        return Array.isArray(message) ? message.join(", ") : message;
      }
    }
    if (error instanceof Error) {
      return error.message;
    }
    return null;
  }

  /**
   * The HTTP status of a failed API call: of the axios error itself, or of the
   * axios error that a service keeps as the `cause` of the error it rethrows.
   */
  static getStatus(error: unknown): number | undefined {
    const source = error instanceof Error && error.cause ? error.cause : error;
    return isAxiosError(source) ? source.response?.status : undefined;
  }
}

export default ErrorHelper;
