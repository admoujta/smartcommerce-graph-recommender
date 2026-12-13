from datetime import date, datetime, time, timedelta, timezone

from pydantic import BaseModel, model_validator


class DateRange(BaseModel):
    start: date | None = None
    end: date | None = None

    @model_validator(mode="after")
    def ordered(self) -> "DateRange":
        if self.start and self.end and self.start > self.end:
            raise ValueError("Start date must be on or before end date")
        return self

    def mongo(self) -> dict[str, datetime]:
        bounds = {}
        if self.start:
            bounds["$gte"] = datetime.combine(self.start, time.min, timezone.utc)
        if self.end and self.end < date.max:
            bounds["$lt"] = datetime.combine(self.end + timedelta(days=1), time.min, timezone.utc)
        return bounds

    def includes(self, value: datetime) -> bool:
        return (not self.start or value.date() >= self.start) and (not self.end or value.date() <= self.end)
