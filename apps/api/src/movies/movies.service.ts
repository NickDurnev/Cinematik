import {
  ConflictException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { I18nContext, I18nService } from "nestjs-i18n";

import { User } from "@/auth/schema";
import { PageMetaData } from "@/types";

import { CreateMovieDto, GetMoviesDto, UpdateMovieDto } from "./dto";
import MoviesRepository from "./movies.repository";
import { Movie, UserMovieId } from "./schema";

@Injectable()
class MoviesService {
  constructor(
    private moviesRepository: MoviesRepository,
    private readonly i18n: I18nService,
  ) {}

  getMovies(
    getDto: GetMoviesDto,
    user: User,
  ): Promise<{ data: Movie[]; meta: PageMetaData }> {
    return this.moviesRepository.getMovies(getDto, user);
  }

  async createMovie(
    createMovieDto: CreateMovieDto,
    user: User,
  ): Promise<Movie> {
    const movie = await this.moviesRepository.createMovie(createMovieDto, user);
    if (!movie) {
      throw new ConflictException(
        this.i18n.t("content.movieAlreadyInLibrary", {
          lang: I18nContext.current().lang,
        }),
      );
    }
    return movie;
  }

  async updateMovie(
    movieId: string,
    updateMovieDto: UpdateMovieDto,
    user: User,
  ): Promise<Movie> {
    const movie = await this.moviesRepository.updateMovie(
      movieId,
      updateMovieDto,
      user,
    );
    return movie ?? this.throwMovieNotFound();
  }

  async deleteMovie(movieId: string, user: User): Promise<Movie> {
    const movie = await this.moviesRepository.deleteMovie(movieId, user);
    return movie ?? this.throwMovieNotFound();
  }

  getUserMovieIds(user: User): Promise<UserMovieId[]> {
    return this.moviesRepository.getUserMovieIds(user);
  }

  private throwMovieNotFound(): never {
    throw new NotFoundException(
      this.i18n.t("content.movieNotFound", {
        lang: I18nContext.current().lang,
      }),
    );
  }
}

export default MoviesService;
