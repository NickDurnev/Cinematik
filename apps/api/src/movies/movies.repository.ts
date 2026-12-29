import {
  Inject,
  Injectable,
  InternalServerErrorException,
  Logger,
} from "@nestjs/common";
import { and, eq, sql } from "drizzle-orm";
import { NodePgDatabase } from "drizzle-orm/node-postgres";

import { User } from "@/auth/schema";
import { DATABASE_CONNECTION } from "@/database/database.connection";
import { PageMetaData } from "@/types";

import { CreateMovieDto, GetMoviesDto, UpdateMovieDto } from "./dto";
import { Movie, movies, UserMovieId } from "./schema";

@Injectable()
class MoviesRepository {
  constructor(
    @Inject(DATABASE_CONNECTION)
    private readonly database: NodePgDatabase,
  ) {}

  private logger = new Logger("MoviesRepository");

  async getMovies(
    getDto: GetMoviesDto,
    user: User,
  ): Promise<{ data: Movie[]; meta: PageMetaData }> {
    const { page, category } = getDto;
    const pageSize = 10;
    const pageNumber = parseInt(page, 10) || 1;
    const offsetValue = (pageNumber - 1) * pageSize;

    try {
      // 1. Get paginated movies
      const userMovies = await this.database
        .select()
        .from(movies)
        .where(and(eq(movies.category, category), eq(movies.user_id, user.id)))
        .limit(pageSize)
        .offset(offsetValue);
      // 2. Get total count (filtered)
      const [{ count }] = await this.database
        .select({ count: sql<number>`count(*)` })
        .from(movies)
        .where(and(eq(movies.category, category), eq(movies.user_id, user.id)));
      // 3. Build meta
      const total = Number(count);
      const totalPages = Math.ceil(total / pageSize);
      return {
        data: userMovies,
        meta: {
          total,
          page: pageNumber,
          limit: pageSize,
          total_pages: totalPages,
        },
      };
    } catch (error) {
      this.logger.error(
        `Failed to get movies". GetDto: ${JSON.stringify(getDto)}`,
        error.stack,
      );
      throw new InternalServerErrorException();
    }
  }

  /** Returns `undefined` when the caller already has this title (same media type and `idb_id`). */
  async createMovie(
    createMovieDto: CreateMovieDto,
    user: User,
  ): Promise<Movie | undefined> {
    try {
      const [newMovie] = await this.database
        .insert(movies)
        .values({
          ...createMovieDto,
          user_id: user.id,
        })
        .onConflictDoNothing({
          target: [movies.user_id, movies.media_type, movies.idb_id],
        })
        .returning();

      return newMovie;
    } catch (error) {
      this.logger.error(
        `Failed to create movie for user "${user.name}". CreateDto: ${JSON.stringify(createMovieDto)}`,
        error.stack,
      );
      throw new InternalServerErrorException();
    }
  }

  async updateMovie(
    movieId: string,
    updateMovieDto: UpdateMovieDto,
    user: User,
  ): Promise<Movie | undefined> {
    const { category } = updateMovieDto;

    try {
      const [updatedMovie] = await this.database
        .update(movies)
        .set({
          ...(category && { category }),
        })
        .where(and(eq(movies.id, movieId), eq(movies.user_id, user.id)))
        .returning();

      return updatedMovie;
    } catch (error) {
      this.logger.error(
        `Failed to update movie. UpdateDto: ${JSON.stringify(updateMovieDto)}`,
        error.stack,
      );
      throw new InternalServerErrorException();
    }
  }

  async deleteMovie(movieId: string, user: User): Promise<Movie | undefined> {
    try {
      const [deletedMovie] = await this.database
        .delete(movies)
        .where(and(eq(movies.id, movieId), eq(movies.user_id, user.id)))
        .returning();

      return deletedMovie;
    } catch (error) {
      this.logger.error("Failed to delete movie", error.stack);
      throw new InternalServerErrorException();
    }
  }

  async getUserMovieIds(user: User): Promise<UserMovieId[]> {
    try {
      return await this.database
        .select({
          id: movies.id,
          idb_id: movies.idb_id,
          category: movies.category,
          media_type: movies.media_type,
        })
        .from(movies)
        .where(eq(movies.user_id, user.id));
    } catch (error) {
      this.logger.error("Failed to get user movie ids", error.stack);
      throw new InternalServerErrorException();
    }
  }
}

export default MoviesRepository;
