import { apiClient } from "@/libs/axios";
import ErrorHelper from "@/libs/error-helper";
import { IApiResponse, IPaginatedResponse } from "@/types/general";
import {
  CategoryEnum,
  IAddToLibraryMovieDto,
  ILibraryMovie,
  ILibraryMoviePartial,
} from "@/types/library";

export const getLibraryMovies = async ({
  page,
  category,
}: {
  page: number;
  category: CategoryEnum;
}): Promise<IPaginatedResponse<ILibraryMovie>> => {
  try {
    const response = await apiClient.get<IPaginatedResponse<ILibraryMovie>>(
      "movies",
      {
        params: {
          page,
          category,
        },
      },
    );

    return response.data;
  } catch (error) {
    const errorMessage = ErrorHelper.getMessage(error);
    throw new Error(errorMessage ?? "Failed to get movies", { cause: error });
  }
};

export const getAllLibraryMovies = async (): Promise<
  IApiResponse<ILibraryMoviePartial[]>
> => {
  try {
    const response =
      await apiClient.get<IApiResponse<ILibraryMoviePartial[]>>("movies/ids");

    return response.data;
  } catch (error) {
    const errorMessage = ErrorHelper.getMessage(error);
    throw new Error(errorMessage ?? "Failed to get movies", { cause: error });
  }
};

export const addMovieToLibrary = async (
  addMovieToLibraryDto: IAddToLibraryMovieDto,
): Promise<IApiResponse<ILibraryMovie>> => {
  try {
    const response = await apiClient.post<IApiResponse<ILibraryMovie>>(
      "movies",
      addMovieToLibraryDto,
    );

    return response.data;
  } catch (error) {
    const errorMessage = ErrorHelper.getMessage(error);
    throw new Error(errorMessage ?? "Failed to add movie");
  }
};

export const updateLibraryMovie = async ({
  id,
  category,
}: {
  id: string;
  category: CategoryEnum;
}): Promise<IApiResponse<ILibraryMovie>> => {
  try {
    const response = await apiClient.patch<IApiResponse<ILibraryMovie>>(
      `movies/${id}`,
      {
        category,
      },
    );

    return response.data;
  } catch (error) {
    const errorMessage = ErrorHelper.getMessage(error);
    throw new Error(errorMessage ?? "Failed to update movie");
  }
};

export const deleteMovieFromLibrary = async (
  id: string,
): Promise<IApiResponse<ILibraryMovie>> => {
  try {
    const response = await apiClient.delete<IApiResponse<ILibraryMovie>>(
      `movies/${id}`,
    );

    return response.data;
  } catch (error) {
    const errorMessage = ErrorHelper.getMessage(error);
    throw new Error(errorMessage ?? "Failed to delete movie");
  }
};
