import { plainToInstance } from "class-transformer";
import { validate } from "class-validator";

import CreateMovieDto from "@/movies/dto/create-movie.dto";

const validBody = {
  idb_id: 49046,
  poster_path: "/poster.jpg",
  category: "favorites",
  title: "All Quiet on the Western Front",
  vote_average: 7.8,
  genres: [{ id: "28", name: "Action" }],
  release_date: "2022-10-07",
  overview: "A young German soldier's terrifying experiences.",
};

const errorsFor = async (body: object) =>
  (await validate(plainToInstance(CreateMovieDto, body))).map(e => e.property);

describe("CreateMovieDto", () => {
  it("should accept a numeric vote_average when the body is valid", async () => {
    expect(await errorsFor(validBody)).toEqual([]);
  });

  it("should reject vote_average when it is a string", async () => {
    expect(await errorsFor({ ...validBody, vote_average: "7.8" })).toEqual([
      "vote_average",
    ]);
  });

  it.each([
    "movie",
    "tv",
  ])("should accept media_type when it is %s", async media_type => {
    expect(await errorsFor({ ...validBody, media_type })).toEqual([]);
  });

  it("should accept the body when media_type is absent", async () => {
    expect(await errorsFor(validBody)).not.toContain("media_type");
  });

  it("should reject media_type when it is null", async () => {
    expect(await errorsFor({ ...validBody, media_type: null })).toEqual([
      "media_type",
    ]);
  });

  it("should reject media_type when it is not movie or tv", async () => {
    expect(await errorsFor({ ...validBody, media_type: "book" })).toEqual([
      "media_type",
    ]);
  });

  it.each([
    "title",
    "tagline",
  ])("should accept %s when it has 255 characters", async field => {
    expect(await errorsFor({ ...validBody, [field]: "a".repeat(255) })).toEqual(
      [],
    );
  });

  it.each([
    "title",
    "tagline",
  ])("should reject %s when it has more than 255 characters", async field => {
    expect(await errorsFor({ ...validBody, [field]: "a".repeat(256) })).toEqual(
      [field],
    );
  });
});
