import {
  Body,
  Controller,
  Delete,
  Get,
  HttpStatus,
  Logger,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { AuthGuard } from "@nestjs/passport";
import {
  ApiBearerAuth,
  ApiBody,
  ApiExtraModels,
  ApiOperation,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from "@nestjs/swagger";
import { I18nContext, I18nService } from "nestjs-i18n";

import { GetUser } from "@/auth/get-user.decorator";
import { User } from "@/auth/schema";
import { ResponseCode, ResponseWrapper } from "@/types";
import { buildResponse } from "@/utils/response/response-wrapper";

import {
  CreateMovieDto,
  GetMoviesDto,
  GetUserMovieIdsDto,
  UpdateMovieDto,
} from "./dto";
import {
  CreateMovieApiBody,
  CreateMovieApiResponse,
  CreateMovieConflictApiResponse,
  GetMovieIdsApiResponse,
  GetMoviesApiResponse,
  UpdateMovieApiBody,
  UpdateMovieApiResponse,
} from "./movies.docs";
import MoviesService from "./movies.service";
import { Movie, UserMovieId } from "./schema";

// A malformed id names no entry: answer 404, as for an unknown id.
const ENTRY_ID_PIPE = new ParseUUIDPipe({
  errorHttpStatusCode: HttpStatus.NOT_FOUND,
});

@ApiTags("Movies")
@ApiExtraModels(GetUserMovieIdsDto)
@Controller("movies")
@UseGuards(AuthGuard())
class MoviesController {
  private logger = new Logger("MoviesController");

  constructor(
    private moviesService: MoviesService,
    private readonly i18n: I18nService,
  ) {}

  @Get()
  @ApiOperation({ summary: "Get all movies" })
  @ApiQuery({
    name: "page",
    required: true,
    type: String,
    description: "Page number",
  })
  @ApiResponse(GetMoviesApiResponse)
  async getMovies(
    @Query() getDto: GetMoviesDto,
    @GetUser() user: User,
  ): Promise<ResponseWrapper<Movie[]>> {
    const { data, meta } = await this.moviesService.getMovies(getDto, user);
    return buildResponse({ data, meta });
  }

  @ApiBearerAuth()
  @Post()
  @ApiOperation({ summary: "Create a new movie" })
  @ApiBody(CreateMovieApiBody)
  @ApiResponse(CreateMovieApiResponse)
  @ApiResponse({
    status: 400,
    description: "Bad request - invalid movie data",
  })
  @ApiResponse(CreateMovieConflictApiResponse)
  async createMovie(
    @Body() createMovieDto: CreateMovieDto,
    @GetUser() user: User,
  ): Promise<ResponseWrapper<Movie>> {
    this.logger.verbose(
      `User "${user.name}" creating a new movie. Data: ${JSON.stringify(
        createMovieDto,
      )}`,
    );
    const data = await this.moviesService.createMovie(createMovieDto, user);
    return buildResponse({
      data,
      code: ResponseCode.CREATED,
      message: this.i18n.t("content.movieCreated", {
        lang: I18nContext.current().lang,
      }),
    });
  }

  @ApiBearerAuth()
  @Patch(":id")
  @ApiOperation({ summary: "Update a movie" })
  @ApiBody(UpdateMovieApiBody)
  @ApiResponse(UpdateMovieApiResponse)
  @ApiResponse({
    status: 404,
    description: "Movie not found",
  })
  updateMovieById(
    @Param("id", ENTRY_ID_PIPE) id: string,
    @Body() updateMovieDto: UpdateMovieDto,
    @GetUser() user: User,
  ): Promise<Movie> {
    this.logger.verbose(
      `User "${user.name}" updating movie ${id}. Data: ${JSON.stringify(
        updateMovieDto,
      )}`,
    );
    return this.moviesService.updateMovie(id, updateMovieDto, user);
  }

  @ApiBearerAuth()
  @Delete(":id")
  @ApiOperation({ summary: "Delete a movie" })
  @ApiResponse({
    status: 200,
    description: "Movie deleted successfully",
  })
  @ApiResponse({
    status: 404,
    description: "Movie not found",
  })
  deleteMovieById(
    @Param("id", ENTRY_ID_PIPE) id: string,
    @GetUser() user: User,
  ): Promise<Movie> {
    this.logger.verbose(`User "${user.name}" deleting movie`);
    return this.moviesService.deleteMovie(id, user);
  }

  @Get("ids")
  @ApiOperation({ summary: "Get all user's movie IDB ids" })
  @ApiResponse(GetMovieIdsApiResponse)
  async getUserMovieIds(
    @GetUser() user: User,
  ): Promise<ResponseWrapper<UserMovieId[]>> {
    const data = await this.moviesService.getUserMovieIds(user);
    return buildResponse({ data });
  }
}

export default MoviesController;
