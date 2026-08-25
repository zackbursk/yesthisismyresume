on run argv
    set targetBuddy to item 1 of argv
    set targetMessage to item 2 of argv
    tell application "Messages"
        set targetService to id of 1st service whose service type = iMessage
        set targetPerson to buddy targetBuddy of service id targetService
        send targetMessage to targetPerson
    end tell
end run
