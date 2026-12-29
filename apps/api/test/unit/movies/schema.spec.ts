import { movies } from "@/movies/schema";

describe("movies", () => {
  describe("vote_average", () => {
    it("should map the numeric text of the driver to a number when it reads a row", () => {
      expect(movies.vote_average.mapFromDriverValue("7.5")).toBe(7.5);
    });

    it("should map 0 to the number 0 when it reads a row", () => {
      expect(movies.vote_average.mapFromDriverValue("0")).toBe(0);
    });
  });

  describe("media_type", () => {
    it("should default to movie when an insert gives no media type", () => {
      expect(movies.media_type.default).toBe("movie");
      expect(movies.media_type.notNull).toBe(true);
    });
  });
});
