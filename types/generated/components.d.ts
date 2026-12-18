import type { Schema, Struct } from '@strapi/strapi';

export interface BlocksAppsFeature extends Struct.ComponentSchema {
  collectionName: 'components_blocks_apps_features';
  info: {
    description: 'Grid of featured Islamic apps (Sibaq, future apps).';
    displayName: 'Apps Feature';
    icon: 'th';
  };
  attributes: {
    headline_ar: Schema.Attribute.String;
    headline_en: Schema.Attribute.String;
    items: Schema.Attribute.Component<'shared.app-card', true> &
      Schema.Attribute.SetMinMax<
        {
          max: 6;
        },
        number
      >;
  };
}

export interface BlocksAudioEmbed extends Struct.ComponentSchema {
  collectionName: 'components_blocks_audio_embeds';
  info: {
    description: 'Audio player (uploaded media or external URL). Native HTML5 audio \u2014 zero JS.';
    displayName: 'Audio Embed';
    icon: 'headphones';
  };
  attributes: {
    caption: Schema.Attribute.Text;
    file: Schema.Attribute.Media<'audios' | 'files'>;
    title: Schema.Attribute.String;
    transcript_url: Schema.Attribute.String;
    url: Schema.Attribute.String;
  };
}

export interface BlocksCategoryStrip extends Struct.ComponentSchema {
  collectionName: 'components_blocks_category_strips';
  info: {
    description: 'A featured-hero + small-thumb grid for one category. Editor picks the category; latest articles render automatically.';
    displayName: 'Category Strip';
    icon: 'stack';
  };
  attributes: {
    category: Schema.Attribute.Relation<'oneToOne', 'api::category.category'>;
    headline_ar: Schema.Attribute.String;
    headline_en: Schema.Attribute.String;
    layout: Schema.Attribute.Enumeration<
      ['hero-grid', 'horizontal-scroll', 'three-up']
    > &
      Schema.Attribute.DefaultTo<'hero-grid'>;
    limit: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 12;
          min: 3;
        },
        number
      > &
      Schema.Attribute.DefaultTo<7>;
    see_more_label: Schema.Attribute.String;
    source: Schema.Attribute.Enumeration<['category', 'featured-flag']> &
      Schema.Attribute.DefaultTo<'category'>;
  };
}

export interface BlocksCtaBlock extends Struct.ComponentSchema {
  collectionName: 'components_blocks_cta_blocks';
  info: {
    description: 'Call to action section';
    displayName: 'CTA Block';
    icon: 'cursor';
  };
  attributes: {
    button_link: Schema.Attribute.String & Schema.Attribute.Required;
    button_text: Schema.Attribute.String & Schema.Attribute.Required;
    description: Schema.Attribute.Text;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface BlocksDailyTiles extends Struct.ComponentSchema {
  collectionName: 'components_blocks_daily_tiles';
  info: {
    description: 'Row of small daily-content tiles (ayah, hadith, wisdom, dua, etc.)';
    displayName: 'Daily Tiles';
    icon: 'th-large';
  };
  attributes: {
    headline_ar: Schema.Attribute.String;
    headline_en: Schema.Attribute.String;
    items: Schema.Attribute.Component<'shared.daily-tile', true> &
      Schema.Attribute.SetMinMax<
        {
          max: 8;
        },
        number
      >;
  };
}

export interface BlocksDivineNamesFeature extends Struct.ComponentSchema {
  collectionName: 'components_blocks_divine_names_features';
  info: {
    description: 'Promo for the Asma Allah surface. Either a card CTA to /asma-allah, or a horizontal strip of N name tiles.';
    displayName: 'Divine Names Feature';
    icon: 'star';
  };
  attributes: {
    body_ar: Schema.Attribute.Text;
    cta_label: Schema.Attribute.String;
    headline_ar: Schema.Attribute.String;
    mode: Schema.Attribute.Enumeration<['card-cta', 'strip']> &
      Schema.Attribute.DefaultTo<'card-cta'>;
    strip_count: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 12;
          min: 3;
        },
        number
      > &
      Schema.Attribute.DefaultTo<9>;
  };
}

export interface BlocksEditorPick extends Struct.ComponentSchema {
  collectionName: 'components_blocks_editor_picks';
  info: {
    description: 'Curated bundle of hand-picked articles (featured series, themed selections).';
    displayName: 'Editor Pick';
    icon: 'bookmark';
  };
  attributes: {
    articles: Schema.Attribute.Relation<'oneToMany', 'api::article.article'>;
    headline_ar: Schema.Attribute.String;
    headline_en: Schema.Attribute.String;
    layout: Schema.Attribute.Enumeration<['two-up', 'three-up', 'magazine']> &
      Schema.Attribute.DefaultTo<'three-up'>;
    limit: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 12;
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<4>;
    mode: Schema.Attribute.Enumeration<['hand-picked', 'flag-driven']> &
      Schema.Attribute.DefaultTo<'hand-picked'>;
    subhead: Schema.Attribute.Text;
  };
}

export interface BlocksHero extends Struct.ComponentSchema {
  collectionName: 'components_blocks_heroes';
  info: {
    description: 'Hero banner with background image and CTA';
    displayName: 'Hero';
    icon: 'picture';
  };
  attributes: {
    background_image: Schema.Attribute.Media<'images'>;
    button_link: Schema.Attribute.String;
    button_text: Schema.Attribute.String;
    subtitle: Schema.Attribute.Text;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface BlocksHomeHero extends Struct.ComponentSchema {
  collectionName: 'components_blocks_home_heroes';
  info: {
    description: 'Top-of-page hero. Carousel pulls latest featured articles (or a hand-picked list); single mode renders one large editorial card.';
    displayName: 'Home Hero';
    icon: 'picture';
  };
  attributes: {
    articles: Schema.Attribute.Relation<'oneToMany', 'api::article.article'>;
    eyebrow: Schema.Attribute.String;
    limit: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 8;
          min: 1;
        },
        number
      > &
      Schema.Attribute.DefaultTo<5>;
    mode: Schema.Attribute.Enumeration<
      ['latest-featured', 'hand-picked', 'flag-driven']
    > &
      Schema.Attribute.DefaultTo<'latest-featured'>;
    variant: Schema.Attribute.Enumeration<['carousel', 'single']> &
      Schema.Attribute.DefaultTo<'carousel'>;
  };
}

export interface BlocksImageBlock extends Struct.ComponentSchema {
  collectionName: 'components_blocks_image_blocks';
  info: {
    description: 'Image with optional caption';
    displayName: 'Image Block';
    icon: 'landscape';
  };
  attributes: {
    caption: Schema.Attribute.String;
    image: Schema.Attribute.Media<'images'> & Schema.Attribute.Required;
  };
}

export interface BlocksNewsletterCta extends Struct.ComponentSchema {
  collectionName: 'components_blocks_newsletter_ctas';
  info: {
    description: 'Email signup block. Submissions are stored in api::newsletter-subscriber.newsletter-subscriber via /api/newsletter.';
    displayName: 'Newsletter CTA';
    icon: 'envelop';
  };
  attributes: {
    body_ar: Schema.Attribute.Text;
    consent_label: Schema.Attribute.String;
    cta_label: Schema.Attribute.String;
    enabled: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<true>;
    headline_ar: Schema.Attribute.String;
    placeholder: Schema.Attribute.String;
    success_message: Schema.Attribute.String;
  };
}

export interface BlocksServiceItem extends Struct.ComponentSchema {
  collectionName: 'components_blocks_service_items';
  info: {
    description: 'Individual service entry';
    displayName: 'Service Item';
    icon: 'bulletList';
  };
  attributes: {
    description: Schema.Attribute.Text & Schema.Attribute.Required;
    icon: Schema.Attribute.String;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface BlocksServicesBlock extends Struct.ComponentSchema {
  collectionName: 'components_blocks_services_blocks';
  info: {
    description: 'Grid of services or features';
    displayName: 'Services Block';
    icon: 'apps';
  };
  attributes: {
    description: Schema.Attribute.Text;
    items: Schema.Attribute.Component<'blocks.service-item', true>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface BlocksTextBlock extends Struct.ComponentSchema {
  collectionName: 'components_blocks_text_blocks';
  info: {
    description: 'Rich text content section';
    displayName: 'Text Block';
    icon: 'align-left';
  };
  attributes: {
    content: Schema.Attribute.RichText & Schema.Attribute.Required;
    heading: Schema.Attribute.String;
  };
}

export interface BlocksYoutubeEmbed extends Struct.ComponentSchema {
  collectionName: 'components_blocks_youtube_embeds';
  info: {
    description: 'Embedded YouTube video with a click-to-load facade (zero JS until interaction).';
    displayName: 'YouTube Embed';
    icon: 'play';
  };
  attributes: {
    aspect_ratio: Schema.Attribute.Enumeration<['16:9', '9:16', '1:1', '4:3']> &
      Schema.Attribute.DefaultTo<'16:9'>;
    caption: Schema.Attribute.Text;
    title: Schema.Attribute.String;
    url: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface EditorialJourneyStep extends Struct.ComponentSchema {
  collectionName: 'components_editorial_journey_steps';
  info: {
    description: '\u062E\u0637\u0648\u0629 \u0641\u064A \u0631\u062D\u0644\u0629: \u0647\u062F\u0641 \u0648\u0627\u062D\u062F \u0641\u0642\u0637.';
    displayName: 'Journey step';
    icon: 'arrowRight';
  };
  attributes: {
    article: Schema.Attribute.Relation<'oneToOne', 'api::article.article'>;
    audio: Schema.Attribute.Relation<
      'oneToOne',
      'api::audio-recording.audio-recording'
    >;
    journey: Schema.Attribute.Relation<'oneToOne', 'api::journey.journey'>;
    name: Schema.Attribute.Relation<'oneToOne', 'api::divine-name.divine-name'>;
    note: Schema.Attribute.Text &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 600;
      }>;
    passage: Schema.Attribute.Relation<
      'oneToOne',
      'api::quran-passage.quran-passage'
    >;
    source: Schema.Attribute.Relation<
      'oneToOne',
      'api::reference-source.reference-source'
    >;
    startSeconds: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 86400;
          min: 0;
        },
        number
      >;
    targetAnchor: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 48;
      }>;
    title: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 200;
      }>;
    video: Schema.Attribute.Relation<'oneToOne', 'api::video.video'>;
  };
}

export interface EditorialLink extends Struct.ComponentSchema {
  collectionName: 'components_editorial_links';
  info: {
    description: '\u0631\u0627\u0628\u0637 \u064A\u0639\u062A\u0645\u062F\u0647 \u0627\u0644\u0645\u0627\u0644\u0643: \u0646\u0648\u0639 \u0627\u0644\u0639\u0644\u0627\u0642\u0629 + \u0647\u062F\u0641 \u0648\u0627\u062D\u062F \u0641\u0642\u0637. \u00AB\u0648\u0631\u0648\u062F \u0646\u0635\u064A \u0645\u0628\u0627\u0634\u0631\u00BB \u064A\u062E\u062A\u0644\u0641 \u0639\u0646 \u00AB\u0627\u0631\u062A\u0628\u0627\u0637 \u062A\u062D\u0631\u064A\u0631\u064A\u00BB.';
    displayName: 'Editorial link';
    icon: 'link';
  };
  attributes: {
    article: Schema.Attribute.Relation<'oneToOne', 'api::article.article'>;
    audio: Schema.Attribute.Relation<
      'oneToOne',
      'api::audio-recording.audio-recording'
    >;
    journey: Schema.Attribute.Relation<'oneToOne', 'api::journey.journey'>;
    label: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 160;
      }>;
    name: Schema.Attribute.Relation<'oneToOne', 'api::divine-name.divine-name'>;
    passage: Schema.Attribute.Relation<
      'oneToOne',
      'api::quran-passage.quran-passage'
    >;
    relationType: Schema.Attribute.Enumeration<
      [
        'direct_occurrence',
        'editorial_association',
        'explains',
        'recording',
        'source',
        'next_step',
      ]
    > &
      Schema.Attribute.Required;
    sectionId: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 48;
      }>;
    source: Schema.Attribute.Relation<
      'oneToOne',
      'api::reference-source.reference-source'
    >;
    startSeconds: Schema.Attribute.Integer &
      Schema.Attribute.SetMinMax<
        {
          max: 86400;
          min: 0;
        },
        number
      >;
    targetAnchor: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 48;
      }>;
    video: Schema.Attribute.Relation<'oneToOne', 'api::video.video'>;
  };
}

export interface EditorialReview extends Struct.ComponentSchema {
  collectionName: 'components_editorial_reviews';
  info: {
    description: '\u062D\u0627\u0644\u0629 \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629. \u0627\u0644\u0627\u0639\u062A\u0645\u0627\u062F \u0644\u0635\u0627\u062D\u0628 \u0627\u0644\u0645\u0648\u0642\u0639 \u0641\u0642\u0637\u060C \u0648\u064A\u064F\u0631\u0628\u0637 \u0628\u0646\u0633\u062E\u0629 \u0627\u0644\u0645\u062D\u062A\u0648\u0649 \u0646\u0641\u0633\u0647\u0627\u061B \u0623\u064A \u062A\u0639\u062F\u064A\u0644 \u0628\u0639\u062F\u0647 \u064A\u0639\u064A\u062F \u0627\u0644\u062D\u0627\u0644\u0629 \u0625\u0644\u0649 \u00AB\u0642\u064A\u062F \u0627\u0644\u0645\u0631\u0627\u062C\u0639\u0629\u00BB.';
    displayName: 'Editorial review';
    icon: 'check';
  };
  attributes: {
    approvedAt: Schema.Attribute.DateTime & Schema.Attribute.Private;
    approvedBy: Schema.Attribute.String &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 200;
      }>;
    approvedRevisionHash: Schema.Attribute.String &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 64;
      }>;
    ownerNote: Schema.Attribute.Text &
      Schema.Attribute.Private &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 2000;
      }>;
    status: Schema.Attribute.Enumeration<
      ['draft', 'in_review', 'approved', 'changes_requested']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'draft'>;
  };
}

export interface EditorialSection extends Struct.ComponentSchema {
  collectionName: 'components_editorial_sections';
  info: {
    description: '\u0642\u0633\u0645 \u0628\u0645\u0639\u0631\u0651\u0641 \u062B\u0627\u0628\u062A (anchor) \u062A\u064F\u0631\u0628\u0637 \u0628\u0647 \u0627\u0644\u0645\u0631\u0627\u062C\u0639 \u0648\u0627\u0644\u062A\u0633\u062C\u064A\u0644\u0627\u062A. \u0644\u0627 \u062A\u063A\u064A\u0651\u0631 \u0627\u0644\u0645\u0639\u0631\u0651\u0641 \u0628\u0639\u062F \u0627\u0644\u0646\u0634\u0631.';
    displayName: 'Reading section';
    icon: 'layer';
  };
  attributes: {
    anchor: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 48;
      }>;
    body: Schema.Attribute.Blocks;
    heading: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 200;
      }>;
  };
}

export interface MediaChapter extends Struct.ComponentSchema {
  collectionName: 'components_media_chapters';
  info: {
    description: '\u0641\u0635\u0644 \u062F\u0627\u062E\u0644 \u062A\u0633\u062C\u064A\u0644: \u0639\u0646\u0648\u0627\u0646 \u0648\u0648\u0642\u062A \u0627\u0644\u0628\u062F\u0627\u064A\u0629 \u0628\u0627\u0644\u062B\u0648\u0627\u0646\u064A.';
    displayName: 'Chapter';
    icon: 'clock';
  };
  attributes: {
    anchor: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 48;
      }>;
    startSeconds: Schema.Attribute.Integer &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMax<
        {
          max: 86400;
          min: 0;
        },
        number
      >;
    title: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 200;
      }>;
  };
}

export interface NavigationSocialLink extends Struct.ComponentSchema {
  collectionName: 'components_navigation_social_links';
  info: {
    description: 'Social media link';
    displayName: 'Social Link';
    icon: 'earth';
  };
  attributes: {
    platform: Schema.Attribute.Enumeration<
      [
        'twitter',
        'facebook',
        'instagram',
        'linkedin',
        'youtube',
        'tiktok',
        'github',
      ]
    > &
      Schema.Attribute.Required;
    url: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedAppCard extends Struct.ComponentSchema {
  collectionName: 'components_shared_app_cards';
  info: {
    description: 'Featured-app tile (Sibaq, etc.)';
    displayName: 'App Card';
    icon: 'rocket';
  };
  attributes: {
    cta_label: Schema.Attribute.String;
    description: Schema.Attribute.Text;
    href: Schema.Attribute.String & Schema.Attribute.Required;
    icon: Schema.Attribute.String;
    open_in_new_tab: Schema.Attribute.Boolean &
      Schema.Attribute.DefaultTo<true>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
    tone: Schema.Attribute.Enumeration<['emerald', 'amber', 'neutral']> &
      Schema.Attribute.DefaultTo<'emerald'>;
  };
}

export interface SharedDailyTile extends Struct.ComponentSchema {
  collectionName: 'components_shared_daily_tiles';
  info: {
    description: 'A single tile in the daily-content row (ayah / hadith / wisdom / dua)';
    displayName: 'Daily Tile';
    icon: 'calendar';
  };
  attributes: {
    href: Schema.Attribute.String;
    icon: Schema.Attribute.String;
    label: Schema.Attribute.String & Schema.Attribute.Required;
    reference: Schema.Attribute.String;
    text: Schema.Attribute.Text & Schema.Attribute.Required;
    tone: Schema.Attribute.Enumeration<['emerald', 'amber']> &
      Schema.Attribute.DefaultTo<'emerald'>;
  };
}

export interface SharedFaqItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_faq_items';
  info: {
    description: 'A single question and answer pair shown to readers and emitted as FAQPage structured data';
    displayName: 'FAQ Item';
    icon: 'question';
  };
  attributes: {
    answer: Schema.Attribute.RichText &
      Schema.Attribute.Required &
      Schema.Attribute.CustomField<
        'plugin::ckeditor5.CKEditor',
        {
          preset: 'defaultHtml';
        }
      >;
    question: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 200;
      }>;
  };
}

export interface SharedLink extends Struct.ComponentSchema {
  collectionName: 'components_shared_links';
  info: {
    description: 'Navigation link';
    displayName: 'Link';
    icon: 'link';
  };
  attributes: {
    is_external: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    name: Schema.Attribute.String & Schema.Attribute.Required;
    url: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedLinkGroup extends Struct.ComponentSchema {
  collectionName: 'components_shared_link_groups';
  info: {
    description: 'A titled group of links (used for footer columns and similar grouped lists).';
    displayName: 'Link Group';
    icon: 'bulletList';
  };
  attributes: {
    links: Schema.Attribute.Component<'shared.link', true>;
    title: Schema.Attribute.String & Schema.Attribute.Required;
  };
}

export interface SharedNavItem extends Struct.ComponentSchema {
  collectionName: 'components_shared_nav_items';
  info: {
    description: 'Navigation item with optional one-level dropdown';
    displayName: 'Nav Item';
    icon: 'link';
  };
  attributes: {
    highlight: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    href: Schema.Attribute.String;
    is_external: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    label: Schema.Attribute.String & Schema.Attribute.Required;
    sub_items: Schema.Attribute.Component<'shared.link', true>;
  };
}

export interface SharedPhysicalLocation extends Struct.ComponentSchema {
  collectionName: 'components_shared_physical_locations';
  info: {
    description: 'Optional physical address for ONSITE/HYBRID jobs';
    displayName: 'Physical Location';
    icon: 'map';
  };
  attributes: {
    city: Schema.Attribute.String;
    country: Schema.Attribute.String & Schema.Attribute.Required;
    region: Schema.Attribute.String;
  };
}

export interface SharedSeo extends Struct.ComponentSchema {
  collectionName: 'components_shared_seos';
  info: {
    description: 'SEO metadata for pages and articles';
    displayName: 'SEO';
    icon: 'search';
  };
  attributes: {
    canonical_url: Schema.Attribute.String;
    meta_description: Schema.Attribute.Text &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 160;
      }>;
    meta_title: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 70;
      }>;
    no_index: Schema.Attribute.Boolean & Schema.Attribute.DefaultTo<false>;
    og_image: Schema.Attribute.Media<'images'>;
    structured_data: Schema.Attribute.JSON;
  };
}

export interface SharedSourceCitation extends Struct.ComponentSchema {
  collectionName: 'components_shared_source_citations';
  info: {
    description: 'A cited source. Pick a kind so readers and search engines understand the type of evidence (Quran, hadith, scholarly, medical, research, book, other)';
    displayName: 'Source';
    icon: 'book';
  };
  attributes: {
    kind: Schema.Attribute.Enumeration<
      ['quran', 'hadith', 'scholarly', 'medical', 'research', 'book', 'other']
    > &
      Schema.Attribute.Required &
      Schema.Attribute.DefaultTo<'other'>;
    label: Schema.Attribute.String &
      Schema.Attribute.Required &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 200;
      }>;
    reference: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 300;
      }>;
    url: Schema.Attribute.String &
      Schema.Attribute.SetMinMaxLength<{
        maxLength: 500;
      }>;
  };
}

declare module '@strapi/strapi' {
  export module Public {
    export interface ComponentSchemas {
      'blocks.apps-feature': BlocksAppsFeature;
      'blocks.audio-embed': BlocksAudioEmbed;
      'blocks.category-strip': BlocksCategoryStrip;
      'blocks.cta-block': BlocksCtaBlock;
      'blocks.daily-tiles': BlocksDailyTiles;
      'blocks.divine-names-feature': BlocksDivineNamesFeature;
      'blocks.editor-pick': BlocksEditorPick;
      'blocks.hero': BlocksHero;
      'blocks.home-hero': BlocksHomeHero;
      'blocks.image-block': BlocksImageBlock;
      'blocks.newsletter-cta': BlocksNewsletterCta;
      'blocks.service-item': BlocksServiceItem;
      'blocks.services-block': BlocksServicesBlock;
      'blocks.text-block': BlocksTextBlock;
      'blocks.youtube-embed': BlocksYoutubeEmbed;
      'editorial.journey-step': EditorialJourneyStep;
      'editorial.link': EditorialLink;
      'editorial.review': EditorialReview;
      'editorial.section': EditorialSection;
      'media.chapter': MediaChapter;
      'navigation.social-link': NavigationSocialLink;
      'shared.app-card': SharedAppCard;
      'shared.daily-tile': SharedDailyTile;
      'shared.faq-item': SharedFaqItem;
      'shared.link': SharedLink;
      'shared.link-group': SharedLinkGroup;
      'shared.nav-item': SharedNavItem;
      'shared.physical-location': SharedPhysicalLocation;
      'shared.seo': SharedSeo;
      'shared.source-citation': SharedSourceCitation;
    }
  }
}
