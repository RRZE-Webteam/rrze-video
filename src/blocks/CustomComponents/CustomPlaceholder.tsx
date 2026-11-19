import { __ } from "@wordpress/i18n";
import { Placeholder, Button, BaseControl } from "@wordpress/components";
import { video } from "@wordpress/icons";
import { useId, useState } from "@wordpress/element";

import { getSourceAttributes } from "../Utils/utils";

interface CustomPlaceholderProps {
  attributes: {
    url: string;
  };
  setAttributes: (newAttributes: { [key: string]: string }) => void;
}

/**
 * Creates the Placeholder for the default videoblock.
 * @param props Current URL and the callback that stores the selected source.
 * @returns JSX element
 */
const CustomPlaceholder = ({
  attributes,
  setAttributes,
}: CustomPlaceholderProps) => {
  const inputId = useId();
  const [inputURL, setInputURL] = useState(attributes.url);

  /** Store the provider, orientation and canonical URL together. */
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const source = getSourceAttributes(inputURL);
    if (source) {
      setAttributes(source);
    }
  };

  return (
    <Placeholder icon={video} label={__("Add your Video URL", "rrze-video")}>
      <p>
        {__(
          "Add your Video URL from FAU Videoportal, YouTube, ARD, ZDF or Vimeo.",
          "rrze-video"
        )}
      </p>
      <br />
      <form onSubmit={handleSubmit}>
        <BaseControl
          label={__("Video URL", "rrze-video")}
          id={inputId}
          className="rrze-video-editor-input"
        >
          <input
            className="rrze-video-input-field"
            id={inputId}
            type="url"
            value={inputURL}
            onChange={(event) => setInputURL(event.target.value)}
            placeholder={__("Update the Video URL", "rrze-video")}
            style={{ width: "100%" }}
          />
        </BaseControl>
        <Button variant="primary" type="submit">
          {__("Embed Video from URL", "rrze-video")}
        </Button>
      </form>
    </Placeholder>
  );
};

export default CustomPlaceholder;
