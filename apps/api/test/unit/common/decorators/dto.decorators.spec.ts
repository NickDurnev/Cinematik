import { validate } from "class-validator";

import { IsName } from "@/common/decorators/dto.decorators";

class NameProbe {
  @IsName()
  name: string;

  constructor(name: string) {
    this.name = name;
  }
}

describe("IsName", () => {
  it.each([
    ["1 character", "a".repeat(1), false],
    ["2 characters", "a".repeat(2), true],
    ["40 characters", "a".repeat(40), true],
    ["41 characters", "a".repeat(41), false],
  ])("should handle a name of %s", async (_label, name, valid) => {
    const errors = await validate(new NameProbe(name));
    expect(errors.length === 0).toBe(valid);
  });
});
