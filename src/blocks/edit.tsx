import { __ } from "@wordpress/i18n";
import { ToolbarGroup, ToolbarItem, ToolbarButton, Spinner, __experimentalConfirmDialog as ConfirmDialog } from "@wordpress/components";
import { trash, plus, reset, pencil } from "@wordpress/icons";
import { useBlockProps, BlockControls } from "@wordpress/block-editor";
import ServerSideRender from "@wordpress/server-side-render";
import { useState, useEffect, useMemo } from "@wordpress/element";
import ChapterMarkerCreator from "./CustomComponents/ChapterMarkerCreator";
import PlayerPreview from "./CustomComponents/PlayerPreview";
import { HeadingSelector } from "./CustomComponents/HeadingSelector";
import CustomInspectorControls from "./InspectorControlAreaComponents/CustomInspectorControls";
import CustomPlaceholder from "./CustomComponents/CustomPlaceholder";
import { isTextInString, isFauVideoUrl, isYouTubeUrl } from "./Utils/utils";
import { readChapters, type ChapterMarker } from "./Utils/chapters";
import { sendUrlToApi } from "./Utils/apiService";
import type { ApiResponse } from "./Utils/types";
import type { PlayerConfig, PlayerTime } from "../player/types";
import "./editor.scss";

interface BlockAttributes {
  id: string;
  url: string;
  rand: string;
  aspectratio: string;
  secureclipid?: number;
  show: string;
  titletag: string;
  poster: string;
  textAlign: string;
  loop: boolean;
  start: number;
  clipstart: number;
  clipend: number;
  provider: string;
  orientation: string;
  chapterMarkers: string;
  viewType: "audio" | "video";
}

interface EditProps {
  attributes: BlockAttributes;
  setAttributes: (attributes: Partial<BlockAttributes>) => void;
}

const initialTime: PlayerTime = { currentTime: 0, duration: 0, clipStart: 0, clipEnd: 0 };

/**
 * Edit a dynamic video block while keeping service responses out of the saved content.
 *
 * @param props Stored block attributes and Gutenberg's update callback.
 * @returns Source controls, the preview and chapter editing tools.
 */
export default function Edit({ attributes, setAttributes }: EditProps) {
  const blockProps = useBlockProps();
  const { id, url, rand, secureclipid } = attributes;
  const needsPreview = !secureclipid && (url ? isFauVideoUrl(url) : Boolean(id || rand));
  const [result, setResult] = useState<ApiResponse | null>(null);
  const [time, setTime] = useState<PlayerTime>(initialTime);
  const [error, setError] = useState("");
  const [isOpen, setIsOpen] = useState(false);
  const [isChapterMarkerModalOpen, setIsChapterMarkerModalOpen] = useState(false);
  const markers = useMemo(() => readChapters(attributes.chapterMarkers), [attributes.chapterMarkers]);

  useEffect(() => {
    setResult(null);
    setError("");
    setTime(initialTime);
    if (!needsPreview) {
      return;
    }
    const request = new AbortController();
    sendUrlToApi(url, id, rand, request.signal).then((response) => {
      if (!request.signal.aborted) {
        setResult(response);
        if (response.error) {
          setError(response.message || __("Video data could not be obtained.", "rrze-video"));
        }
      }
    }).catch(() => {
      if (!request.signal.aborted) {
        setError(__("Video data could not be obtained.", "rrze-video"));
      }
    });
    return () => request.abort();
  }, [url, id, rand, needsPreview]);

  const video = result?.video;
  const title = video?.title || "";
  const youtube = (url && isYouTubeUrl(url)) || video?.provider_name === "YouTube";
  const Heading = /^h[2-6]$/.test(attributes.titletag) ? attributes.titletag as "h2" | "h3" | "h4" | "h5" | "h6" : "h2";
  const config: PlayerConfig | undefined = needsPreview && result?.player ? {
    ...result.player,
    aspectRatio: attributes.aspectratio,
    poster: attributes.poster || result.player.poster,
    start: attributes.start,
    clipStart: attributes.clipstart,
    clipEnd: attributes.clipend,
    loop: attributes.loop,
    chapters: markers,
  } : undefined;

  /** Save chapter edits in the JSON format supported by legacy blocks. */
  function saveMarkers(updated: ChapterMarker[]) {
    setAttributes({ chapterMarkers: JSON.stringify(updated) });
  }

  /** Remove the cue containing the playhead in the source timeline. */
  function handleDeleteCurrentMarker() {
    saveMarkers(markers.filter((cue) => time.currentTime < cue.startTime || time.currentTime >= cue.endTime));
  }

  /** Reset the selected source and all source-specific editing options. */
  function resetBlock() {
    setIsOpen(false);
    setAttributes({
      url: "", id: "", rand: "", secureclipid: undefined, poster: "", titletag: "h2",
      show: "", textAlign: "", provider: "fauvideo", orientation: "landscape", aspectratio: "16/9",
      viewType: "video", loop: false, start: 0, clipstart: 0, clipend: 0, chapterMarkers: "[]",
    });
  }

  /** Select the preview that matches the stored source and current request state. */
  function renderPreview() {
    if (secureclipid) {
      return <p>{__("Eine Vorschau zugriffsgeschützter Videos im Editor ist nicht möglich.", "rrze-video")}</p>;
    }
    if (config) {
      return <PlayerPreview config={config} onTime={setTime} />;
    }
    if (error) {
      return <p role="alert">{error}</p>;
    }
    if (needsPreview && !result) {
      return <Spinner />;
    }
    if (youtube) {
      return (
        <div className={"rrze-video youtube-error-513 ar-" + attributes.aspectratio.replace("/", "-") + " " + attributes.textAlign.toLowerCase()}>
          <p>{__("YouTube Videos cannot be previewed inside the BlockEditor. Use the Site Preview instead to preview the Video instead.", "rrze-video")}</p>
        </div>
      );
    }
    return <ServerSideRender block="rrze/rrze-video" attributes={{ ...attributes }} />;
  }

  return (
    <div {...blockProps}>
      <CustomInspectorControls
        attributes={attributes}
        setAttributes={setAttributes}
      />
      {id || url || rand || secureclipid ? (
        <>
          <ConfirmDialog
            isOpen={isOpen}
            onCancel={() => setIsOpen(false)}
            onConfirm={resetBlock}
          >
            {__(
              "Are you sure you want to reset the video block to factory settings?",
              "rrze-video"
            )}
          </ConfirmDialog>
          <BlockControls>
            <ToolbarGroup>
              {isTextInString("Title", attributes.show) && (
                <HeadingSelector
                  attributes={attributes}
                  setAttributes={setAttributes}
                />
              )}
              <ToolbarItem>
                {() => (
                  <ToolbarButton
                    icon={trash}
                    label={__("Reset Video block", "rrze-video")}
                    onClick={() => setIsOpen(true)}
                  />
                )}
              </ToolbarItem>
            </ToolbarGroup>
            {config ? (
              <ToolbarGroup>
                <ToolbarItem>
                  {() => (
                    <>
                      <ToolbarButton
                        icon={plus}
                        label={__("Add Chapter Markers", "rrze-video")}
                        onClick={() => setIsChapterMarkerModalOpen(true)}
                      />
                      <ToolbarButton
                        icon={reset}
                        label={__("Delete Current Marker", "rrze-video")}
                        onClick={handleDeleteCurrentMarker}
                        disabled={
                          !markers.some(
                            (marker: ChapterMarker) =>
                              time.currentTime >= marker.startTime &&
                              time.currentTime < marker.endTime
                          )
                        }
                      />
                      <ToolbarButton
                        icon={pencil}
                        label={__("Edit Markers", "rrze-video")}
                        onClick={() => setIsChapterMarkerModalOpen(true)}
                      />
                    </>
                  )}
                </ToolbarItem>
              </ToolbarGroup>
            ) : null}
          </BlockControls>
          {isChapterMarkerModalOpen && (
            <ChapterMarkerCreator
              markers={markers}
              setMarkers={saveMarkers}
              onClose={() => setIsChapterMarkerModalOpen(false)}
              times={{
                playerCurrentTime: time.currentTime,
                playerClipStart: time.clipStart,
                playerClipEnd: time.clipEnd,
                playerDuration: time.duration,
              }}
            />
          )}
          <div className={secureclipid ? "securedVideo" : undefined}>
            {video && title && isTextInString("Title", attributes.show) && (
              <Heading>{title}</Heading>
            )}
            {renderPreview()}
            {(video || youtube) && attributes.url && isTextInString("link", attributes.show) && (
              <p className="rrze-video-link">
                <a href={attributes.url} target="_blank" rel="noreferrer">
                  {attributes.url}
                </a>
              </p>
            )}
            {video?.description && isTextInString("desc", attributes.show) && (
              <p className="rrze-video-desc">{video?.description}</p>
            )}
            {video && isTextInString("meta", attributes.show) && (
              <dl className="meta">
                <dt>{__("Autor", "rrze-video")}</dt>
                <dd>{video?.author_name}</dd>
                <dt>{__("Quelle", "rrze-video")}</dt>
                <dd>
                  <a href={video?.provider_videoindex_url}>
                    {video?.provider_videoindex_url?.replace("https://", "")}
                  </a>
                </dd>
                <dt>{__("Audioformat", "rrze-video")}</dt>
                <dd>
                  <a href={video?.alternative_Audio}>
                    {video?.alternative_Audio?.replace("https://", "")}
                  </a>
                </dd>
                <dt>{__("Provider", "rrze-video")}</dt>
                <dd>
                  {__(
                    "Videoportal der FAU (Friedrich-Alexander-Universität Erlangen-Nürnberg)",
                    "rrze-video"
                  )}
                </dd>
              </dl>
            )}
          </div>
        </>
      ) : (
        <CustomPlaceholder
          attributes={attributes}
          setAttributes={setAttributes}
        />
      )}
    </div>
  );
}
