import {
  ArgumentsHost,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from "@nestjs/common";

import { ResponseCode } from "@/types";
import ResponseExceptionFilter from "@/utils/response/response-exception.filter";

describe("ResponseExceptionFilter", () => {
  const filter = new ResponseExceptionFilter();
  const json = jest.fn();
  const status = jest.fn().mockReturnValue({ json });
  const host = {
    switchToHttp: () => ({ getResponse: () => ({ status }) }),
  } as unknown as ArgumentsHost;

  afterEach(() => {
    jest.clearAllMocks();
  });

  const body = () => json.mock.calls[0][0];

  describe("catch", () => {
    it("should join the validation messages when the message is a list", () => {
      filter.catch(
        new BadRequestException(["a must be x", "b must be y"]),
        host,
      );

      expect(status).toHaveBeenCalledWith(400);
      expect(body()).toMatchObject({
        data: null,
        code: 400,
        message: "a must be x; b must be y",
        status: "error",
      });
    });

    it("should keep the strings and drop the other items when the list is mixed", () => {
      filter.catch(new BadRequestException(["a", 7, null]), host);

      expect(body().message).toBe("a");
    });

    it("should keep the default text when the list has no string", () => {
      filter.catch(new BadRequestException([7, null]), host);

      expect(body().message).toBe("Internal server error");
    });

    it("should keep a string message", () => {
      filter.catch(new BadRequestException("bad thing"), host);

      expect(body().message).toBe("bad thing");
    });

    it("should answer 403 with code 403 when the exception is forbidden", () => {
      filter.catch(new ForbiddenException("no"), host);

      expect(status).toHaveBeenCalledWith(403);
      expect(body()).toMatchObject({
        code: ResponseCode.FORBIDDEN,
        message: "no",
      });
      expect(body().code).toBe(403);
    });

    it("should answer 503 with code 503 when the service is unavailable", () => {
      filter.catch(new ServiceUnavailableException("later"), host);

      expect(status).toHaveBeenCalledWith(503);
      expect(body()).toMatchObject({ code: 503, message: "later" });
    });

    it("should keep the output for a status without a mapping", () => {
      filter.catch(new HttpException("teapot", 418), host);

      expect(status).toHaveBeenCalledWith(418);
      expect(body()).toMatchObject({ code: 400, message: "teapot" });
    });

    it("should keep the output for a non-HTTP error", () => {
      filter.catch(new Error("boom"), host);

      expect(status).toHaveBeenCalledWith(HttpStatus.INTERNAL_SERVER_ERROR);
      expect(body()).toMatchObject({
        data: null,
        code: 400,
        message: "boom",
        status: "error",
      });
    });
  });
});
