// Curated one-to-two-sentence descriptions for the Collections tab cards,
// keyed by the exact `book` value the backend returns. Sathya Sai Speaks
// volumes and year-based series entries share their book's description.

export const COLLECTION_DESCRIPTIONS = {
  // ── Vahinis ──────────────────────────────────────────────────────────────
  "Bhagavatha Vahini":
    "The story of the Bhagavata retold by Swami — the glory of the Lord's avatars and the devotion of those who lived for Him.",
  "Dharma Vahini":
    "The stream of righteousness: what dharma truly means and how to live it in daily conduct, family life, and spiritual practice.",
  "Dhyana Vahini":
    "Practical guidance on meditation — preparing the mind, the discipline of regular practice, and the inner transformation dhyana brings.",
  "Gita Vahini":
    "Swami's own commentary on the Bhagavad Gita, unfolding Krishna's teaching to Arjuna chapter by chapter for the modern seeker.",
  "Jnana Vahini":
    "The stream of eternal wisdom: discriminating the real from the unreal and realizing the Atma as one's true self.",
  "Leela Kaivalya Vahini":
    "The cosmic play of the Divine — how the Lord's leela pervades creation and draws the seeker toward liberation.",
  "Prasanthi Vahini":
    "The supreme peace of Prasanthi: stilling the agitations of the mind to reach the highest inner peace.",
  "Prasnothara Vahini":
    "Questions and answers with Swami on the spiritual path — doubts of seekers resolved with clarity and compassion.",
  "Prema Vahini":
    "The stream of divine love: cultivating prema as the surest path to God and the foundation of all sadhana.",
  "Ramakatha Rasa Vahini, Vol 1":
    "The sweet story of Rama, retold by Swami as an inner journey — every character and episode a lesson for the aspirant.",
  "Ramakatha Rasa Vahini, Vol 2":
    "The story of Rama continued, from the Dandaka forest to the end of the avatar's play.",
  "Sandeha Nivarini":
    "The clearance of spiritual doubts — a dialogue that removes the seeker's confusions about sadhana, scripture, and self.",
  "Sri Sathya Sai Vahini":
    "Swami's message on the human predicament and its resolution — the essential teaching of Sathya Sai in one stream.",
  "Sutra Vahini":
    "Aphorisms of the Brahma Sutras illumined — the essence of Vedantic inquiry made accessible.",
  "Upanishad Vahini":
    "The message of the principal Upanishads distilled — the eternal truths of the Vedas for the earnest student.",
  "Vidya Vahini":
    "True education as the flowering of character — vidya that illumines the inner person, not mere information.",

  // ── Books / series ───────────────────────────────────────────────────────
  "Sathya Sai Speaks":
    "Discourses delivered by Swami across the decades — the living voice of His teaching, volume by volume.",
  "Unpublished Discourses":
    "Discourses that are not in the published volumes of Sathya Sai Speaks.",
  "Summer Showers":
    "Discourses from the Summer Course in Indian Culture and Spirituality at Brindavan, addressed especially to students.",

  // ── SSSIO ────────────────────────────────────────────────────────────────
  "SSIO Guidelines":
    "How the Sathya Sai International Organization and its centers are run: principles, structure, and activities (July 2017).",
  "Nine Point Code of Conduct":
    "The nine practices Swami gave members for their spiritual and personal development.",
};

export const getCollectionDescription = ({ book }) =>
  COLLECTION_DESCRIPTIONS[book] || "";
