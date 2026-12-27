/**
 * Published articles, technical guides, and video tutorials.
 * Add one object per published item only after at least one destination URL is live.
 * Dates use YYYY-MM-DD. Local image paths are root-relative (for example, /img/cover.webp).
 *
 * @typedef {Object} PortfolioContent
 * @property {string} id
 * @property {string} title
 * @property {string} description
 * @property {"Linux"|"IT Support"|"Networking"|"Software Development"|"DevOps"} category
 * @property {string} date
 * @property {string} image Site-root path or HTTPS URL; use an empty string if unavailable.
 * @property {string} [youtubeUrl]
 * @property {string} [articleUrl]
 * @property {"Medium"|"DEV Community"|"Hashnode"} [articlePlatform]
 * @property {string} [communityUrl] Optional daily.dev discussion URL.
 * @property {boolean} featured
 */
window.portfolioContent = [
    {
        id: 'linux-file-permissions',
        title: 'Linux File Permissions: A Practical Introduction',
        description: 'Learn how Linux permissions control who can read, change, or run a file, and how to inspect them from the terminal.',
        category: 'Linux',
        date: '2026-12-05',
        image: 'https://i.ytimg.com/vi/UJNd1m8VtEo/hqdefault.jpg',
        youtubeUrl: 'https://youtu.be/UJNd1m8VtEo',
        articleUrl: 'https://dev.to/edwardm-01/linux-file-permissions-explained-who-can-read-write-or-execute-your-files-22pd',
        articlePlatform: 'DEV Community',
        featured: true
    },
    {
        id: 'essential-linux-commands',
        title: 'Essential Linux Commands for Beginners',
        description: 'Get started in the terminal with commands for navigating folders, working with files, and finding help, followed by a short practice challenge.',
        category: 'Linux',
        date: '2026-11-25',
        image: 'https://i.ytimg.com/vi/unnFsk6GlH0/hqdefault.jpg',
        youtubeUrl: 'https://youtu.be/unnFsk6GlH0',
        featured: false
    }
];
