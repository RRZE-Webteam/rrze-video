//Imports for necessary WordPress libraries
import { __ } from "@wordpress/i18n";
import apiFetch from "@wordpress/api-fetch";
import {
  RadioControl,
  __experimentalDivider as Divider,
  __experimentalSpacer as Spacer,
  Notice,
} from "@wordpress/components";
import { useState, useEffect } from "@wordpress/element";

/**
 * Creates the ID Selection for the video library selector inside the InspectorControls
 * @param {Object} props The video block attributes and their setter.
 * @returns {React.ReactElement} Radio buttons for the video library.
 * @see CustomInspectorControls
 */
const VideoIDSelector = (props) => {
  const [videoInformation, setVideoInformation] = useState([]);
  const { attributes, setAttributes } = props;

  /**
   * Select a video from the local library and clear the previous direct URL.
   *
   * @param {string} videoID Local post ID or an empty selection.
   */
  const handleOnChangeVideoCat = (videoID) => {
    setAttributes({
      url: "",
      id: videoID,
    });
  };

  useEffect(() => {
    const request = new AbortController();

    /** Load the available library entries and ignore updates after unmounting. */
    async function loadVideos() {
      try {
        const videos = await apiFetch({ path: "/wp/v2/rrze-video/", signal: request.signal });
        if (!request.signal.aborted) {
          setVideoInformation(videos.map((video) => ({ id: video.id, title: video.title.rendered })));
        }
      } catch (error) {
        if (!request.signal.aborted) {
          console.error(error);
        }
      }
    }

    loadVideos();
    return () => request.abort();
  }, []);

  return (
    <>
      {videoInformation.length !== 0 && (
        <RadioControl
          label="Video ID"
          selected={attributes.id}
          options={[
            { label: __("No video selected", "rrze-video"), value: "" },
            ...videoInformation.map((video) => ({
              label: `${video.title} (${video.id})`,
              value: video.id.toString(),
            })),
          ]}
          onChange={(value) => handleOnChangeVideoCat(value)}
        />
      )}
      {videoInformation.length === 0 && (
        <>
          <Divider />
          <Spacer>
            <Notice status="info" isDismissible={false}>
              {__(
                "Add Videos via Dashboard > Video Library to use this feature.",
                "rrze-video"
              )}
            </Notice>
          </Spacer>
        </>
      )}
    </>
  );
};

export default VideoIDSelector;
