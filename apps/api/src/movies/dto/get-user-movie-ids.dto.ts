import { ApiProperty } from "@nestjs/swagger";

/** One item of the `GET /movies/ids` response. Documentation only. */
class GetUserMovieIdsDto {
  @ApiProperty({
    description: "Library entry id",
    format: "uuid",
    example: "3f0c2a4e-8f9b-4c1d-9a51-2b7e6d0c1f42",
  })
  id: string;

  @ApiProperty({
    description: "TMDB id of the title",
    type: "integer",
    example: 49046,
  })
  idb_id: number;

  @ApiProperty({
    description: "Library category of the entry",
    enum: ["favorites", "watched"],
    example: "favorites",
  })
  category: "favorites" | "watched";

  @ApiProperty({
    description: "Media type of the title",
    enum: ["movie", "tv"],
    example: "movie",
  })
  media_type: "movie" | "tv";
}

export default GetUserMovieIdsDto;
