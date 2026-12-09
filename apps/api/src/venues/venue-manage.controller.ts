import {
  closureCreateSchema,
  openingHoursUpdateSchema,
  photoOrderSchema,
  VENUE_PHOTO_MAX_BYTES,
  venueGamesUpdateSchema,
  venueInfoUpdateSchema,
  venueManageSchema,
  venueTonightSchema,
} from '@lucko/shared'
import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  type NestInterceptor,
  Param,
  Patch,
  PayloadTooLargeException,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger'
import { catchError, throwError } from 'rxjs'
import type { z } from 'zod'
import { VenueRoles } from '../auth/auth.decorators'
import { ZodBody, ZodResponse } from '../common/zod'
import { VenueManageService } from './venue-manage.service'

/** Photo trop lourde : message en français au lieu du « File too large » de multer. */
const photoTooLarge: NestInterceptor = {
  intercept: (_context, next) =>
    next
      .handle()
      .pipe(
        catchError((error) =>
          throwError(() =>
            error instanceof PayloadTooLargeException
              ? new PayloadTooLargeException(
                  `Photo trop lourde : ${VENUE_PHOTO_MAX_BYTES / 1024 / 1024} Mo maximum`,
                )
              : error,
          ),
        ),
      ),
}

/**
 * Espace lieu : la fiche que le gérant tient à jour (LKO-175 à 178) et l'accueil « Ce soir » (LKO-180),
 * que le staff voit aussi pour préparer la soirée.
 */
@ApiTags('venues')
@Controller('venues/:venueId')
export class VenueManageController {
  constructor(private readonly venues: VenueManageService) {}

  @Get('manage')
  @VenueRoles('MANAGER')
  @ZodResponse(venueManageSchema)
  get(@Param('venueId') venueId: string) {
    return this.venues.get(venueId)
  }

  /** Infos pratiques (LKO-175) : seuls les champs envoyés changent ; vide = retiré. */
  @Patch('manage')
  @VenueRoles('MANAGER')
  @ZodResponse(venueManageSchema)
  update(
    @Param('venueId') venueId: string,
    @ZodBody(venueInfoUpdateSchema) input: z.output<typeof venueInfoUpdateSchema>,
  ) {
    return this.venues.updateInfo(venueId, input)
  }

  /** Horaires de la semaine (LKO-176), remplacés en bloc. 400 : plages qui se chevauchent. */
  @Put('opening-hours')
  @VenueRoles('MANAGER')
  @ZodResponse(venueManageSchema)
  setHours(
    @Param('venueId') venueId: string,
    @ZodBody(openingHoursUpdateSchema) { hours }: z.output<typeof openingHoursUpdateSchema>,
  ) {
    return this.venues.setHours(venueId, hours)
  }

  /** Fermeture exceptionnelle ou horaires modifiés (LKO-176). */
  @Post('closures')
  @VenueRoles('MANAGER')
  @ZodResponse(venueManageSchema, 201)
  addClosure(
    @Param('venueId') venueId: string,
    @ZodBody(closureCreateSchema) input: z.output<typeof closureCreateSchema>,
  ) {
    return this.venues.addClosure(venueId, input)
  }

  @Delete('closures/:closureId')
  @VenueRoles('MANAGER')
  @ZodResponse(venueManageSchema)
  removeClosure(@Param('venueId') venueId: string, @Param('closureId') closureId: string) {
    return this.venues.removeClosure(venueId, closureId)
  }

  /** Ajoute une photo (LKO-177) : JPEG, PNG ou WebP, 8 Mo, 10 photos au plus (409 au-delà). */
  @Post('photos')
  @VenueRoles('MANAGER')
  @UseInterceptors(
    photoTooLarge,
    FileInterceptor('file', { limits: { fileSize: VENUE_PHOTO_MAX_BYTES } }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiBody({
    schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } },
  })
  @ZodResponse(venueManageSchema, 201)
  addPhoto(@Param('venueId') venueId: string, @UploadedFile() file?: { buffer: Buffer }) {
    if (!file) throw new BadRequestException('Photo manquante')
    return this.venues.addPhoto(venueId, file.buffer)
  }

  @Put('photos/order')
  @VenueRoles('MANAGER')
  @ZodResponse(venueManageSchema)
  orderPhotos(
    @Param('venueId') venueId: string,
    @ZodBody(photoOrderSchema) { ids }: z.output<typeof photoOrderSchema>,
  ) {
    return this.venues.orderPhotos(venueId, ids)
  }

  @Delete('photos/:photoId')
  @VenueRoles('MANAGER')
  @ZodResponse(venueManageSchema)
  removePhoto(@Param('venueId') venueId: string, @Param('photoId') photoId: string) {
    return this.venues.removePhoto(venueId, photoId)
  }

  /** Jeux disponibles sur place (LKO-178), remplacés en bloc. */
  @Put('games')
  @VenueRoles('MANAGER')
  @ZodResponse(venueManageSchema)
  setGames(
    @Param('venueId') venueId: string,
    @ZodBody(venueGamesUpdateSchema) { gameIds }: z.output<typeof venueGamesUpdateSchema>,
  ) {
    return this.venues.setGames(venueId, gameIds)
  }

  /** Accueil « Ce soir » (LKO-180), pour le gérant comme pour le staff. */
  @Get('tonight')
  @VenueRoles('MANAGER', 'STAFF')
  @ZodResponse(venueTonightSchema)
  tonight(@Param('venueId') venueId: string) {
    return this.venues.tonight(venueId)
  }
}
