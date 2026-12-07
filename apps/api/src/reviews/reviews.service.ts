import { Injectable, NotFoundException } from "@nestjs/common";
import { I18nContext, I18nService } from "nestjs-i18n";

import { User } from "@/auth/schema";
import { PageMetaData, ReviewWithUser } from "@/types";

import { CreateReviewDto, GetReviewsDto, UpdateReviewDto } from "./dto";
import ReviewsRepository from "./reviews.repository";
import { Review } from "./schema";

@Injectable()
class ReviewsService {
  constructor(
    private reviewsRepository: ReviewsRepository,
    private readonly i18n: I18nService,
  ) {}

  getReviews(
    getDto: GetReviewsDto,
    user: User | null,
  ): Promise<{ data: ReviewWithUser[]; meta: PageMetaData }> {
    return this.reviewsRepository.getReviews(getDto, user);
  }

  createReview(createReviewDto: CreateReviewDto, user: User): Promise<Review> {
    return this.reviewsRepository.createReview(createReviewDto, user);
  }

  async updateReview(
    userId: string,
    updateReviewDto: UpdateReviewDto,
  ): Promise<Review> {
    const review = await this.reviewsRepository.updateReview(
      userId,
      updateReviewDto,
    );
    return review ?? this.throwReviewNotFound();
  }

  async deleteReview(userId: string): Promise<Review> {
    const review = await this.reviewsRepository.deleteReview(userId);
    return review ?? this.throwReviewNotFound();
  }

  async getUserReviews(userId: string): Promise<Review> {
    return await this.reviewsRepository.getUserReviews(userId);
  }

  private throwReviewNotFound(): never {
    throw new NotFoundException(
      this.i18n.t("content.reviewNotFound", {
        lang: I18nContext.current().lang,
      }),
    );
  }
}

export default ReviewsService;
