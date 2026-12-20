import { HttpStatus } from "@nestjs/common";
import { HTTP_CODE_METADATA } from "@nestjs/common/constants";

import { PairsController } from "@/pairs/pairs.controller";

describe("PairsController", () => {
  describe("HTTP status", () => {
    it.each([
      "acceptFilters",
      "endSession",
      "recordSwipe",
    ] as const)("should answer 200 when %s succeeds", method => {
      expect(
        Reflect.getMetadata(
          HTTP_CODE_METADATA,
          PairsController.prototype[method],
        ),
      ).toBe(HttpStatus.OK);
    });

    it.each([
      "sendPairRequest",
      "createSession",
    ] as const)("should keep the default 201 when %s succeeds", method => {
      expect(
        Reflect.getMetadata(
          HTTP_CODE_METADATA,
          PairsController.prototype[method],
        ),
      ).toBeUndefined();
    });
  });
});
