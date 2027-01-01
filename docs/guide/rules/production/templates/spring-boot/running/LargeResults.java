package com.org.app.shared.running;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.sql.Connection;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import javax.sql.DataSource;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.spi.LoggingEventBuilder;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.jdbc.datasource.DelegatingDataSource;
import org.springframework.stereotype.Component;

/**
 * Reports a query that gives the app very many rows (PROD-HEAVY-04). For apps with a SQL database.
 *
 * <p>It counts the rows as they are read, so it sees every query, whether JPA or plain SQL sent it.
 * A query with a fetch size is read in parts, and isn't reported.
 */
@Component
class LargeResults implements BeanPostProcessor {

  private static final Logger log = LoggerFactory.getLogger(LargeResults.class);

  private final ObjectProvider<RunningLimits> limits;
  private final ObjectProvider<RunningTasks> tasks;

  LargeResults(ObjectProvider<RunningLimits> limits, ObjectProvider<RunningTasks> tasks) {
    this.limits = limits;
    this.tasks = tasks;
  }

  @Override
  public Object postProcessAfterInitialization(Object bean, String name) {
    return bean instanceof DataSource source ? new WatchedDataSource(source) : bean;
  }

  private final class WatchedDataSource extends DelegatingDataSource {

    private WatchedDataSource(DataSource source) {
      super(source);
    }

    @Override
    public Connection getConnection() throws SQLException {
      return watch(super.getConnection());
    }

    @Override
    public Connection getConnection(String user, String password) throws SQLException {
      return watch(super.getConnection(user, password));
    }
  }

  private Connection watch(Connection connection) {
    return proxy(
        Connection.class,
        (proxy, method, arguments) -> {
          Object result = call(connection, method, arguments);
          return result instanceof Statement statement
              ? watch(statement, method.getReturnType())
              : result;
        });
  }

  private Object watch(Statement statement, Class<?> type) {
    return proxy(
        type,
        (proxy, method, arguments) -> {
          Object result = call(statement, method, arguments);
          return result instanceof ResultSet rows && statement.getFetchSize() == 0
              ? proxy(ResultSet.class, new CountedRows(rows))
              : result;
        });
  }

  /** Counts the rows of one result, and reports it when it was read or closed. */
  private final class CountedRows implements InvocationHandler {

    private final ResultSet rows;
    private int count;

    private CountedRows(ResultSet rows) {
      this.rows = rows;
    }

    @Override
    public Object invoke(Object proxy, Method method, Object[] arguments) throws Throwable {
      Object result = call(rows, method, arguments);
      if ("next".equals(method.getName()) && Boolean.TRUE.equals(result)) {
        count++;
      } else if ("next".equals(method.getName()) || "close".equals(method.getName())) {
        reportOnce();
      }
      return result;
    }

    private void reportOnce() {
      if (count > limits.getObject().resultRows()) {
        report(count);
      }
      count = 0;
    }
  }

  private void report(int rows) {
    LoggingEventBuilder line =
        log.atWarn().addKeyValue("event.name", "result.large").addKeyValue("rows", rows);
    tasks
        .getObject()
        .current()
        .ifPresent(task -> line.addKeyValue(task.kind().field(), task.name()));
    line.log("query gave very many rows");
  }

  private static <T> T proxy(Class<T> type, InvocationHandler handler) {
    return type.cast(
        Proxy.newProxyInstance(
            LargeResults.class.getClassLoader(), new Class<?>[] {type}, handler));
  }

  private static Object call(Object target, Method method, Object[] arguments) throws Throwable {
    try {
      return method.invoke(target, arguments);
    } catch (InvocationTargetException e) {
      throw e.getCause();
    }
  }
}
