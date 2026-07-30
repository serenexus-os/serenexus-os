# ADR 004: Asset Lifecycle

## Status
Accepted

## Context
SereneXus OS needs a robust and efficient way to handle user-uploaded assets, particularly for maps, scenes, and tokens. We are standardizing on **content-hash storage** for these assets. This approach provides several key benefits:
- **Deduplication**: Identical assets uploaded by different users or in different campaigns are only stored once, reducing storage costs.
- **Immutability**: Once stored, an asset cannot change, preventing cache invalidation issues and ensuring historical campaign data remains intact.
- **CDN-Friendly**: Immutable, hash-addressed files are perfectly suited for aggressive edge caching via a Content Delivery Network.
- **Privacy**: Relying on strict processing and metadata stripping ensures potentially sensitive information (like location data in EXIF) is removed before storage.

Furthermore, we must decide how to handle complex virtual tabletop formats like Universal VTT (UVTT). While UVTT is popular, it contains redundant data, varying levels of quality, and potentially unsafe embedded payloads. Therefore, UVTT will be treated as an **import-only** format, not the native internal representation.

## Decision
We will implement a strictly validated import flow for UVTT files and utilize content-hash storage for the resulting processed assets.

### UVTT Import Flow
1. Upload the source file into a quarantined temporary storage location.
2. Enforce a source size limit: 25 MB max (for the free tier).
3. Validate the payload: JSON depth, object count, polygon count, coordinates, base64 image payload size, image dimensions, and import runtime limits.
4. Decode embedded images using safe, memory-bounded libraries; **do not trust** file extensions or MIME types.
5. Normalize UVTT metadata into canonical SereneXus scene objects (map dimensions/origin, grid size, wall/Line-of-Sight polygons, doors/portals, light sources, baked-light status, scene background asset).
6. Strip all EXIF, XMP, IPTC, and embedded nonessential metadata from images.
7. Generate optimized AVIF and WebP derivative images at standard widths: 768, 1280, 1920, 2560, 3840.
8. Store all resulting derivative files indexed by their SHA-256 content hash.
9. Write an immutable asset manifest containing dimensions, MIME type, byte count, source hash, derivative hashes, and the access policy.
10. Delete the original uploaded file after successful processing (unless the user has paid for the original retention feature).
11. Return a human-readable import report to the user detailing what was preserved, transformed, unsupported, warning-level issues, or rejected.

### Storage Infrastructure
- **Provider**: Cloudflare R2
- **Addressing**: SHA-256 content-hash keys
- **Cost Profile**: $0.015/GB-month with no egress charges.

### Quotas
- **Free Tier UVTT Imports**: 10 imports per campaign.
- **Free Tier Storage**: 2 GB total derived storage per GM account.

## Consequences
### Positive
- Safe and secure import process that neutralizes malicious payloads.
- Highly optimized for CDN delivery.
- Deduplication saves significant storage costs.
- Ensures user privacy by aggressively stripping metadata.

### Negative
- Introduces processing delay during asset upload.
- Format conversion is inherently lossy (AVIF/WebP generation).
- Significant storage costs for generating multiple derivative sizes.

### Neutral
- Retention of original uploaded files is gated as a paid feature.

## Links
- [ADR-006 (Deployment)](./006-deployment.md)
