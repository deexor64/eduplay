"use client";

import { useState, FormEvent, useContext } from "react";
import { useSearchParams } from "next/navigation";
import toast from "react-hot-toast";
import { TeacherRole, UserStatus, UserType } from "@prisma/client";
import Title from "@/components/shared/headings/Title";
import InputField from "@/components/register/InputField";
import OptionField from "@/components/register/OptionField";
import FileUpload from "@/components/register/FileUpload";
import RegisterLog from "@/components/register/RegisterLog";
import parseExcel from "@/lib/utils/parseExcel";
import toSentenceCase from "@/lib/utils/toSentenceCase";
import { faTrash } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { accessToken } from "@/lib/supabaseBrowser";
import { AuthContext } from "@/contexts/AuthProvider";
import Unauthorized from "@/components/shared/loading/Unauthorized";

export default function Register() {
  const { role, status } = useContext(AuthContext);
  if (role != TeacherRole.ADMIN || status != UserStatus.ACTIVE) {
    return <Unauthorized />;
  }

  const searchParams = useSearchParams();
  const userRegisterType = searchParams.get("userType") as UserType;

  const [formData, setFormData] = useState({
    firstName: "",
    lastName: "",
    email: "",
    indexNumber: "",
    role: "Demonstrator",
    grade: "1",
  });

  const [isBulk, setIsBulk] = useState(false);
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [inputError, setInputError] = useState<string | null>(null);
  const [logs, setLogs] = useState<
    { type: "info" | "error" | "success"; message: string; timestamp: Date }[]
  >([]);

  function addLog(type: "info" | "error" | "success", message: string) {
    setLogs((prev) => [...prev, { type, message, timestamp: new Date() }]);
  }

  function handleInputChange(e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  function validateRegisterForm(): { status: boolean; message: string } {
    // Email validation
    if (formData.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email)) {
      setInputError("email");
      return { status: false, message: "Please enter a valid email address" };
    }

    return { status: true, message: "" };
  }

  function finalizeRegisterForm() {
    const { role, grade, ...common } = formData;
    const profile = userRegisterType === "TEACHER" ? { role } : { grade };
    return JSON.stringify([{ ...common, ...profile }]);
  }

  async function handleSubmit(e?: FormEvent<HTMLFormElement>) {
    e?.preventDefault();

    let form: string;

    if (isBulk) {
      if (!bulkFile) return addLog("error", "Select a spreadsheet.");

      try {
        form = JSON.stringify(await parseExcel(bulkFile));
      } catch {
        addLog("error", "Check the spreadsheet headers and remove password columns.");
        return;
      }
    } else {
      const valid = validateRegisterForm();
      if (!valid.status) {
        addLog("error", valid.message);
        return;
      }

      form = finalizeRegisterForm();
    }

    toast.promise(
      async () => {
        const url = `/api/register?userRegisterType=${userRegisterType}`;
        const token = await accessToken();
        const res = await fetch(url, {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: form,
        });

        const resData = await res.json();
        if (!resData.status) {
          addLog("error", resData.data);
          throw new Error("Registration was unsuccessful");
        }

        addLog("success", resData.data);

        setFormData({
          firstName: "",
          lastName: "",
          email: "",
          indexNumber: "",
          role: "Demonstrator",
          grade: "1",
        });

        setBulkFile(null);
      },
      {
        loading: "Processing...This may take some time",
        success: "Registration successful",
        error: "Failed to register",
      },
    );
  }

  return (
    <>
      {/* Title */}
      <Title title={`Add ${toSentenceCase(userRegisterType)}s`} back={true} />

      {/* Main */}
      <div className="min-h-[calc(100vh-500px)] relative">
        <div className="flex gap-6 max-w-7xl mx-auto min-h-dvh">
          {/* Action log */}
          <div className="w-2/3 bg-stone-700 rounded shadow-lg p-6">
            {/*Clear log*/}
            <div className="w-8 flex bg-red-200 rounded justify-center items-center p-1 mb-2 mr-0 ml-auto">
              <button
                onClick={() => setLogs([])}
                className="text-red-600 hover:cursor-pointer hover:text-red-500 transition-colors"
                title="Clear Logs"
              >
                <FontAwesomeIcon textAnchor="Clear" icon={faTrash} className="text-xs w-4 h-4" />
              </button>
            </div>

            {/*Log*/}
            <div className="h-full overflow-y-auto space-y-2">
              {logs.length === 0 ? (
                <p className="text-gray-400 text-sm">No logs yet...</p>
              ) : (
                logs.map((log, index) => (
                  <RegisterLog
                    key={index}
                    type={log.type}
                    message={log.message}
                    timestamp={log.timestamp}
                  />
                ))
              )}
            </div>
          </div>

          {/* Form */}
          <div className="w-1/3">
            {/* Bulk switcher */}
            <button
              className="inline-flex items-center justify-center font-medium rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-2
              transition-colors duration-200 w-full px-4 py-3 bg-gray-700 text-white outline-0 hover:bg-gray-800  focus:ring-blue-500 mb-3"
              onClick={() => {
                setIsBulk(!isBulk);
              }}
            >
              {isBulk ? "< Manual register" : "Bulk register >"}
            </button>

            <div className="bg-white rounded-2xl shadow-lg p-8">
              {/* Manual Form */}
              {!isBulk && (
                <form onSubmit={handleSubmit} className="space-y-6">
                  <InputField
                    label="First Name"
                    name="firstName"
                    type="text"
                    value={formData.firstName}
                    error={inputError}
                    onChange={(e) => handleInputChange(e)}
                    required
                    placeholder="Enter first name"
                  />

                  <InputField
                    label="Last Name"
                    name="lastName"
                    type="text"
                    value={formData.lastName}
                    error={inputError}
                    onChange={(e) => handleInputChange(e)}
                    required
                    placeholder="Enter last name"
                  />

                  <InputField
                    label="Index Number"
                    name="indexNumber"
                    type="text"
                    value={formData.indexNumber}
                    error={inputError}
                    onChange={(e) => handleInputChange(e)}
                    required
                    placeholder="Enter the index number"
                  />

                  {userRegisterType === "TEACHER" && (
                    <OptionField
                      label="Role"
                      name="role"
                      type="text"
                      values={Object.values(TeacherRole)
                        .map((val) => toSentenceCase(val))
                        .reverse()}
                      error={inputError}
                      onChange={(e) => handleInputChange(e)}
                      required
                    />
                  )}

                  {userRegisterType === "STUDENT" && (
                    <OptionField
                      label="Grade"
                      name="grade"
                      type="text"
                      values={Object.values(["1", "2", "3", "4", "5"])}
                      error={inputError}
                      onChange={(e) => handleInputChange(e)}
                      required
                    />
                  )}

                  <InputField
                    label="Email"
                    name="email"
                    type="email"
                    value={formData.email}
                    error={inputError}
                    onChange={(e) => handleInputChange(e)}
                    required
                    placeholder="your.email@example.com"
                  />

                  <p>We will email a one-time setup link.</p>

                  <button
                    type="submit"
                    className="inline-flex items-center justify-center font-medium rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-2
                    transition-colors duration-200 w-full  px-4 py-3 text-sm bg-gray-700 text-white  hover:bg-blue-700  focus:ring-blue-500 mb-3"
                  >
                    Register
                  </button>
                </form>
              )}

              {/* Bulk Upload */}
              {isBulk && (
                <>
                  {/*description*/}
                  <p className="text-sm text-gray-600">
                    Use firstName, lastName, email, indexNumber and{" "}
                    {userRegisterType === "TEACHER" ? "role" : "grade"} as column headings. Each
                    person receives a setup link.
                  </p>

                  <div className="space-y-2">
                    <label className="block text-sm font-medium text-gray-700">Excel File</label>

                    <FileUpload
                      handleUpload={(file: File | null) => {
                        if (!file) {
                          addLog("info", `No file selected`);
                          return;
                        }

                        setBulkFile(file);
                        addLog("info", `Spreadsheet selected`);
                      }}
                    />

                    <button
                      className="inline-flex items-center justify-center font-medium rounded-lg focus:outline-none focus:ring-2 focus:ring-offset-2
                    transition-colors duration-200 w-full  px-4 py-3 text-sm bg-gray-700 text-white  hover:bg-blue-700  focus:ring-blue-500 mb-3"
                      onClick={() => handleSubmit()}
                    >
                      Register
                    </button>
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
