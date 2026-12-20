import Link from "next/link";
import InfoBadge from "./InfoBadge";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faPlay, faCheckCircle } from "@fortawesome/free-solid-svg-icons";
import { ActivityDifficulty, Subject } from "@prisma/client";
import randomNumber from "@/lib/utils/randomNumber";
import Image from "next/image";

type ViewActivityItemProps = {
  itemData: {
    activityID: string;
    title: string;
    section: string;
    subject: Subject;
    grade?: 1 | 2 | 3 | 4 | 5;
    isScored: boolean;
    difficulty: ActivityDifficulty;
    newActivity: boolean;
    completed: boolean;
    progressID?: string;
  };
};

export default function StudentViewActivityItem(props: ViewActivityItemProps) {
  const itemData = props.itemData;

  // Get color theme classes based on subject
  const themes = {
    SCIENCE: {
      border: "border-green-500",
      bg: "green-400",
      text: "text-green-800",
      badge: "bg-green-100 text-green-700",
      cardBg: "bg-green-50",
      subjectTag: "bg-green-200 text-green-800",
    },
    ENGLISH: {
      border: "border-red-500",
      bg: "red-400",
      text: "text-red-800",
      badge: "bg-red-100 text-red-700",
      cardBg: "bg-red-50",
      subjectTag: "bg-red-200 text-red-800",
    },
    MATHEMATICS: {
      border: "border-blue-500",
      bg: "blue-400",
      text: "text-blue-800",
      badge: "bg-blue-100 text-blue-700",
      cardBg: "bg-blue-50",
      subjectTag: "bg-blue-200 text-blue-800",
    },
    COMMON: {
      border: "border-gray-500",
      bg: "gray-400",
      text: "text-gray-800",
      badge: "bg-gray-100 text-gray-700",
      cardBg: "bg-gray-50",
      subjectTag: "bg-gray-200 text-gray-800",
    },
  };

  const theme = themes[itemData.subject as Subject];

  return (
    <Link
      href={
        itemData.completed
          ? `/student/progress/${itemData.progressID}`
          : `/student/activities/${itemData.activityID}`
      }
      target="_blank"
      className={`group relative border-2 ${theme.border} rounded-xl p-4
        shadow-md hover:shadow-xl transition-all duration-300 cursor-pointer
        ${theme.cardBg}  hover:bg-gradient-to-br ${theme.bg}
        transform hover:scale-101 hover:-translate-y-1 overflow-hidden h-fit`}
    >
      {/* Content */}
      <div className="relative z-10 flex items-start gap-4">
        {/* Main content area */}
        <div className="min-w-0 flex-1 break-words">
          {/* title and completed badge */}
          <div className="flex items-center mb-3">
            {/* Title */}
            <div className="min-w-0 flex-1 break-words">
              <h3
                className={`font-bold text-lg leading-tight group-hover:text-purple-900 transition-colors ${theme.text}`}
              >
                {itemData.section + " | " + itemData.title}
                {itemData.completed && (
                  <FontAwesomeIcon
                    icon={faCheckCircle}
                    className="ml-1 text-green-600"
                    title="Completed"
                  />
                )}
              </h3>
            </div>
          </div>

          {/* Attribute badges  */}
          <div className="flex flex-wrap gap-2 mb-3">
            {itemData.grade && <InfoBadge type="grade" text={"GRADE " + String(itemData.grade)} />}
            <InfoBadge type="difficulty" text={itemData.difficulty} />
            <InfoBadge type="subject" text={itemData.subject} />
            {itemData.isScored && <InfoBadge type="scored" text="SCORED" emoji="🏆" />}
            {itemData.newActivity && (
              <span className="px-3 py-1 text-md font-semibold bg-violet-500  text-yellow-300 rounded-full animate-bounce shadow-lg scale-110">
                ✨ New
              </span>
            )}
          </div>
        </div>

        {/* person image */}
        <div className="hidden shrink-0 sm:block">
          <Image
            src={`/images/(people)/${itemData.subject.toLocaleLowerCase()}-${randomNumber(1, 5, `${itemData.section + itemData.title}`)}.jpg`}
            alt={`${itemData.title} thumbnail`}
            width={512}
            height={512}
            className="w-24 h-24 xl:w-36 xl:h-36 object-cover rounded-lg border-2 border-white shadow-md"
          />
        </div>
      </div>
    </Link>
  );
}
