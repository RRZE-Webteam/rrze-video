/**
 * ImageSelectorEdit component.
 *
 * This is an adapted copy of the PostFeaturedImage component.
 * Source: https://github.com/WordPress/gutenberg/blob/master/packages/editor/src/components/post-featured-image/index.js
 *
 * This is an adapted copy of the ImageSelector component here:
 * https://github.com/liip/image-selector-example-wp-plugin/blob/master/assets/blocks/image-selector-example/edit.js
 */
// Imports for necessary WordPress libraries
import { __ } from "@wordpress/i18n";
import { withSelect } from "@wordpress/data";

import { MediaUpload, MediaUploadCheck } from "@wordpress/block-editor";
import { Button, ResponsiveWrapper, Spinner } from "@wordpress/components";

const ALLOWED_MEDIA_TYPES = ["image"];

/**
 * Creates a button to select an image from the media library 
 * for the InspectorControls Sidebar. HOC withSelect is used to
 * retrieve the image from the media library.
 * @param {Object} props Block attributes and the selected media attachment.
 * @returns {React.ReactElement} The thumbnail selection controls.
 */
const ImageSelectorEdit = (props) => {
  const { attributes, setAttributes, bgImage } = props;
  const { bgImageId } = attributes;
  const instructions = (
    <p>
      {__(
        "To edit the background image, you need permission to upload media.",
        "rrze-video"
      )}
    </p>
  );

  /**
   * Save the selected media library image as the video poster.
   *
   * @param {{id: number, url: string}} image Selected attachment.
   */
  const onUpdateImage = (image) => {
    setAttributes({
      bgImageId: image.id,
      poster: image.url,
    });
  };

  /** Clear the custom poster and its media library attachment ID. */
  const onRemoveImage = () => {
    setAttributes({
      bgImageId: undefined,
      poster: "",
    });
  };

  return (
      <div className="rrze-video-block-image">
        <MediaUploadCheck fallback={instructions}>
          <MediaUpload
            title={__("Background image", "rrze-video")}
            onSelect={onUpdateImage}
            allowedTypes={ALLOWED_MEDIA_TYPES}
            value={bgImageId}
            render={({ open }) => (
              <Button
                className={
                  !bgImageId
                    ? "editor-post-featured-image__toggle"
                    : "editor-post-featured-image__preview"
                }
                onClick={open}
              >
                {!bgImageId && __("Set Video Thumbnail", "rrze-video")}
                {!!bgImageId && !bgImage && <Spinner />}
                {!!bgImageId && bgImage && (
                  <ResponsiveWrapper
                    naturalWidth={bgImage.media_details.width}
                    naturalHeight={bgImage.media_details.height}
                  >
                    <img
                      src={bgImage.source_url}
                      alt={__("Video Thumbnail", "rrze-video")}
                    />
                  </ResponsiveWrapper>
                )}
              </Button>
            )}
          />
        </MediaUploadCheck>
        {!!bgImageId && bgImage && (
          <MediaUploadCheck>
            <MediaUpload
              title={__("Video Thumbnail", "rrze-video")}
              onSelect={onUpdateImage}
              allowedTypes={ALLOWED_MEDIA_TYPES}
              value={bgImageId}
              render={({ open }) => (
                <Button onClick={open} variant="secondary">
                  {__("Replace Video Thumbnail", "rrze-video")}
                </Button>
              )}
            />
          </MediaUploadCheck>
        )}
        {!!bgImageId && (
          <MediaUploadCheck>
            <Button onClick={onRemoveImage} isLink isDestructive>
              {__("Remove Video Thumbnail", "rrze-video")}
            </Button>
          </MediaUploadCheck>
        )}
      </div>
  );
};

/**
 * HOC withSelect is used to retrieve the image from the media library.
 */
export default withSelect((select, props) => {
    const { getMedia } = select("core");
    const { bgImageId } = props.attributes;

    return {
      bgImage: bgImageId ? getMedia(bgImageId) : null,
    };
})(ImageSelectorEdit);
